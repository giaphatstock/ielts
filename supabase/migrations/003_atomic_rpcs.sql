-- ============================================================================
-- GREEN IELTS — 003_atomic_rpcs.sql
-- Race-Condition-Free Atomic PostgreSQL RPC Functions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. rpc_consume_ai_quota(p_user_id uuid, p_skill text)
-- Uses SELECT ... FOR UPDATE to prevent double-spend race conditions.
-- Checks both personal subscriptions and org-provisioned seat subscriptions.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_consume_ai_quota(
  p_user_id uuid,
  p_skill text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_remaining int;
BEGIN
  IF p_skill NOT IN ('writing', 'speaking') THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'error', 'INVALID_SKILL'
    );
  END IF;

  -- Lock the earliest-expiring active subscription with remaining quota
  IF p_skill = 'writing' THEN
    SELECT s.* INTO v_sub
    FROM public.subscriptions s
    WHERE s.user_id = p_user_id
      AND s.status = 'active'
      AND s.expires_at > now()
      AND s.writing_quota_used < s.writing_quota_total
    ORDER BY s.expires_at ASC
    LIMIT 1
    FOR UPDATE;
  ELSE
    SELECT s.* INTO v_sub
    FROM public.subscriptions s
    WHERE s.user_id = p_user_id
      AND s.status = 'active'
      AND s.expires_at > now()
      AND s.speaking_quota_used < s.speaking_quota_total
    ORDER BY s.expires_at ASC
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'subscription_id', NULL,
      'remaining', 0,
      'error', 'INSUFFICIENT_QUOTA'
    );
  END IF;

  IF p_skill = 'writing' THEN
    UPDATE public.subscriptions
    SET writing_quota_used = writing_quota_used + 1
    WHERE id = v_sub.id;
    v_remaining := v_sub.writing_quota_total - (v_sub.writing_quota_used + 1);
  ELSE
    UPDATE public.subscriptions
    SET speaking_quota_used = speaking_quota_used + 1
    WHERE id = v_sub.id;
    v_remaining := v_sub.speaking_quota_total - (v_sub.speaking_quota_used + 1);
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'subscription_id', v_sub.id,
    'remaining', v_remaining
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. rpc_process_sepay_payment(...)
-- Idempotent SePay webhook processor:
-- - Deduplicates by sepay_id UNIQUE
-- - Matches order by order_code (GRN[A-Z0-9]{8})
-- - Full payment: marks order paid, credits wallet or activates subscriptions
--   (including auto-provisioning Classroom Organization >= 20 seats)
-- - Underpayment: credits received amount to user's wallet & marks order underpaid
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_process_sepay_payment(
  p_sepay_id bigint,
  p_gateway text,
  p_transaction_date timestamptz,
  p_account_number text,
  p_sub_account text,
  p_code text,
  p_transfer_type text,
  p_transfer_amount bigint,
  p_accumulated bigint,
  p_content text,
  p_reference_code text,
  p_order_code text,
  p_raw_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx_id bigint;
  v_order public.orders%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_new_balance bigint;
  v_item jsonb;
  v_plan public.plans%ROWTYPE;
  v_seats int;
  v_skill text;
  v_org_id uuid;
  v_invite_code text;
BEGIN
  -- 1. Idempotency insert
  INSERT INTO public.sepay_transactions (
    sepay_id, gateway, transaction_date, account_number, sub_account,
    code, transfer_type, transfer_amount, accumulated, content,
    reference_code, raw_payload
  )
  VALUES (
    p_sepay_id, p_gateway, p_transaction_date, p_account_number, p_sub_account,
    p_code, p_transfer_type, p_transfer_amount, p_accumulated, p_content,
    p_reference_code, p_raw_payload
  )
  ON CONFLICT (sepay_id) DO NOTHING
  RETURNING id INTO v_tx_id;

  IF v_tx_id IS NULL THEN
    RETURN jsonb_build_object('status', 'duplicate', 'sepay_id', p_sepay_id);
  END IF;

  IF p_transfer_type <> 'in' OR p_order_code IS NULL THEN
    RETURN jsonb_build_object('status', 'unmatched', 'tx_id', v_tx_id);
  END IF;

  -- 2. Lock matching order
  SELECT * INTO v_order
  FROM public.orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'order_not_found', 'tx_id', v_tx_id, 'order_code', p_order_code);
  END IF;

  -- Link transaction to order
  UPDATE public.sepay_transactions
  SET matched_order_id = v_order.id
  WHERE id = v_tx_id;

  IF v_order.status = 'paid' THEN
    RETURN jsonb_build_object('status', 'already_paid', 'order_id', v_order.id);
  END IF;

  -- Ensure wallet row exists and lock it
  INSERT INTO public.wallets (user_id, balance_vnd)
  VALUES (v_order.user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE user_id = v_order.user_id
  FOR UPDATE;

  -- 3. Handle underpayment: credit received amount to wallet and flag underpaid
  IF p_transfer_amount < v_order.total_amount_vnd THEN
    v_new_balance := v_wallet.balance_vnd + p_transfer_amount;

    UPDATE public.wallets
    SET balance_vnd = v_new_balance, updated_at = now()
    WHERE user_id = v_order.user_id;

    INSERT INTO public.wallet_ledger (
      user_id, amount_vnd, balance_after, tx_type, reference_id, note
    )
    VALUES (
      v_order.user_id,
      p_transfer_amount,
      v_new_balance,
      'sepay_topup',
      v_order.order_code,
      'Thanh toán thiếu cho đơn ' || v_order.order_code || ' — đã cộng vào Ví GREEN IELTS'
    );

    UPDATE public.orders
    SET paid_amount_vnd = paid_amount_vnd + p_transfer_amount,
        status = 'underpaid'
    WHERE id = v_order.id;

    RETURN jsonb_build_object(
      'status', 'underpaid',
      'order_id', v_order.id,
      'credited_wallet_vnd', p_transfer_amount
    );
  END IF;

  -- 4. Full payment received
  UPDATE public.orders
  SET paid_amount_vnd = p_transfer_amount,
      status = 'paid',
      paid_at = now()
  WHERE id = v_order.id;

  -- 4a. Wallet Top-Up Order
  IF v_order.order_type = 'wallet_topup' THEN
    v_new_balance := v_wallet.balance_vnd + p_transfer_amount;

    UPDATE public.wallets
    SET balance_vnd = v_new_balance, updated_at = now()
    WHERE user_id = v_order.user_id;

    INSERT INTO public.wallet_ledger (
      user_id, amount_vnd, balance_after, tx_type, reference_id, note
    )
    VALUES (
      v_order.user_id,
      p_transfer_amount,
      v_new_balance,
      'sepay_topup',
      v_order.order_code,
      'Nạp Ví GREEN IELTS qua SePay VietQR'
    );

    RETURN jsonb_build_object(
      'status', 'paid_wallet_topup',
      'order_id', v_order.id,
      'balance_vnd', v_new_balance
    );
  END IF;

  -- 4b. Plan Checkout Order (iterate items_json)
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items_json)
  LOOP
    SELECT * INTO v_plan
    FROM public.plans
    WHERE id = v_item->>'planId';

    IF FOUND THEN
      v_seats := COALESCE((v_item->>'seatCount')::int, 1);
      v_skill := v_item->>'selectedSkill';
      v_org_id := NULL;

      IF v_plan.id = 'classroom' THEN
        IF v_seats < 20 THEN
          v_seats := 20;
        END IF;

        v_invite_code := 'CLS-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));

        INSERT INTO public.organizations (name, owner_id, seat_limit, invite_code, status, expires_at)
        VALUES (
          COALESCE(v_item->>'orgName', 'GREEN IELTS Classroom'),
          v_order.user_id,
          v_seats,
          v_invite_code,
          'active',
          now() + make_interval(days => v_plan.duration_days)
        )
        RETURNING id INTO v_org_id;

        INSERT INTO public.org_members (org_id, user_id, role)
        VALUES (v_org_id, v_order.user_id, 'teacher')
        ON CONFLICT (org_id, user_id) DO NOTHING;

        -- Promote buyer to org_admin if currently student
        UPDATE public.profiles
        SET role = 'org_admin', updated_at = now()
        WHERE id = v_order.user_id AND role = 'student';
      END IF;

      INSERT INTO public.subscriptions (
        user_id, org_id, plan_id, selected_skill, seat_count,
        writing_quota_total, speaking_quota_total,
        status, starts_at, expires_at
      )
      VALUES (
        v_order.user_id,
        v_org_id,
        v_plan.id,
        CASE WHEN v_plan.id = 'single_skill' THEN COALESCE(v_skill, 'reading') ELSE NULL END,
        v_seats,
        v_plan.writing_quota,
        v_plan.speaking_quota,
        'active',
        now(),
        now() + make_interval(days => v_plan.duration_days)
      );
    END IF;
  END LOOP;

  -- Refund overpayment change to wallet if user transferred more than total_amount_vnd
  IF p_transfer_amount > v_order.total_amount_vnd THEN
    v_new_balance := v_wallet.balance_vnd + (p_transfer_amount - v_order.total_amount_vnd);
    UPDATE public.wallets
    SET balance_vnd = v_new_balance, updated_at = now()
    WHERE user_id = v_order.user_id;

    INSERT INTO public.wallet_ledger (
      user_id, amount_vnd, balance_after, tx_type, reference_id, note
    )
    VALUES (
      v_order.user_id,
      p_transfer_amount - v_order.total_amount_vnd,
      v_new_balance,
      'sepay_topup',
      v_order.order_code,
      'Hoàn tiền dư đơn ' || v_order.order_code || ' vào Ví'
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'paid_plan_activated',
    'order_id', v_order.id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. rpc_admin_adjust_user(...)
-- Audited Super-Admin mutation for wallet balance, AI quotas, expiry, role, ban.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_admin_adjust_user(
  p_admin_id uuid,
  p_target_user_id uuid,
  p_wallet_delta_vnd bigint DEFAULT 0,
  p_writing_quota_delta int DEFAULT 0,
  p_speaking_quota_delta int DEFAULT 0,
  p_extend_days int DEFAULT 0,
  p_new_role text DEFAULT NULL,
  p_is_banned boolean DEFAULT NULL,
  p_reason text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_role text;
  v_profile public.profiles%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_sub public.subscriptions%ROWTYPE;
  v_before jsonb;
  v_after jsonb;
  v_new_balance bigint;
BEGIN
  IF length(trim(COALESCE(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Audit reason is required (min 3 characters)';
  END IF;

  SELECT role INTO v_admin_role FROM public.profiles WHERE id = p_admin_id;
  IF v_admin_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: caller is not super_admin';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  INSERT INTO public.wallets (user_id, balance_vnd)
  VALUES (p_target_user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = p_target_user_id FOR UPDATE;

  SELECT * INTO v_sub
  FROM public.subscriptions
  WHERE user_id = p_target_user_id AND status = 'active'
  ORDER BY expires_at DESC
  LIMIT 1
  FOR UPDATE;

  v_before := jsonb_build_object(
    'role', v_profile.role,
    'is_banned', v_profile.is_banned,
    'balance_vnd', v_wallet.balance_vnd,
    'subscription_id', v_sub.id,
    'writing_quota_total', v_sub.writing_quota_total,
    'speaking_quota_total', v_sub.speaking_quota_total,
    'expires_at', v_sub.expires_at
  );

  -- 1. Profile role / ban
  IF p_new_role IS NOT NULL OR p_is_banned IS NOT NULL THEN
    UPDATE public.profiles
    SET role = COALESCE(p_new_role, role),
        is_banned = COALESCE(p_is_banned, is_banned),
        updated_at = now()
    WHERE id = p_target_user_id;
  END IF;

  -- 2. Wallet adjustment
  IF p_wallet_delta_vnd <> 0 THEN
    v_new_balance := v_wallet.balance_vnd + p_wallet_delta_vnd;
    IF v_new_balance < 0 THEN
      RAISE EXCEPTION 'Wallet balance cannot be negative';
    END IF;

    UPDATE public.wallets
    SET balance_vnd = v_new_balance, updated_at = now()
    WHERE user_id = p_target_user_id;

    INSERT INTO public.wallet_ledger (
      user_id, amount_vnd, balance_after, tx_type, note, created_by
    )
    VALUES (
      p_target_user_id, p_wallet_delta_vnd, v_new_balance, 'admin_adjustment', p_reason, p_admin_id
    );
  ELSE
    v_new_balance := v_wallet.balance_vnd;
  END IF;

  -- 3. Subscription quota / expiry adjustment
  IF v_sub.id IS NOT NULL AND (
    p_writing_quota_delta <> 0 OR p_speaking_quota_delta <> 0 OR p_extend_days <> 0
  ) THEN
    UPDATE public.subscriptions
    SET writing_quota_total = GREATEST(writing_quota_used, writing_quota_total + p_writing_quota_delta),
        speaking_quota_total = GREATEST(speaking_quota_used, speaking_quota_total + p_speaking_quota_delta),
        expires_at = expires_at + make_interval(days => p_extend_days)
    WHERE id = v_sub.id
    RETURNING * INTO v_sub;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_target_user_id;

  v_after := jsonb_build_object(
    'role', v_profile.role,
    'is_banned', v_profile.is_banned,
    'balance_vnd', v_new_balance,
    'subscription_id', v_sub.id,
    'writing_quota_total', v_sub.writing_quota_total,
    'speaking_quota_total', v_sub.speaking_quota_total,
    'expires_at', v_sub.expires_at
  );

  INSERT INTO public.admin_audit_logs (
    admin_id, action, target_user_id, before_json, after_json, reason
  )
  VALUES (
    p_admin_id, 'admin_adjust_user', p_target_user_id, v_before, v_after, p_reason
  );

  RETURN jsonb_build_object('success', true, 'before', v_before, 'after', v_after);
END;
$$;
