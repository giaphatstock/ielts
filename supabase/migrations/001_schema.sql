-- ============================================================================
-- GREEN IELTS — 001_schema.sql
-- Production PostgreSQL Schema (Supabase Auth + Billing + GitHub Exams + AI)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. USERS & MULTI-TENANT ORGANIZATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  avatar_url text,
  phone text,
  role text NOT NULL DEFAULT 'student'
    CHECK (role IN ('student', 'org_admin', 'content_manager', 'super_admin')),
  target_band numeric(2,1) CHECK (target_band IS NULL OR (target_band >= 1.0 AND target_band <= 9.0)),
  theme_preference text NOT NULL DEFAULT 'light'
    CHECK (theme_preference IN ('light', 'dark', 'eye-care')),
  locale_preference text NOT NULL DEFAULT 'vi'
    CHECK (locale_preference IN ('vi', 'en')),
  is_banned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seat_limit int NOT NULL CHECK (seat_limit >= 20),
  invite_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'suspended')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.org_members (
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'student'
    CHECK (role IN ('teacher', 'student')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 2. BILLING, WALLETS & SEPAY LEDGER
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  price_vnd bigint NOT NULL CHECK (price_vnd >= 0),
  duration_days int NOT NULL DEFAULT 30 CHECK (duration_days > 0),
  writing_quota int NOT NULL DEFAULT 0 CHECK (writing_quota >= 0),
  speaking_quota int NOT NULL DEFAULT 0 CHECK (speaking_quota >= 0),
  min_seats int NOT NULL DEFAULT 1 CHECK (min_seats >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.plans (id, name, price_vnd, duration_days, writing_quota, speaking_quota, min_seats)
VALUES
  ('single_skill', 'Single Skill', 199000, 30, 0, 0, 1),
  ('classroom', 'Classroom', 300000, 30, 8, 4, 20),
  ('individual', 'Individual', 599000, 30, 16, 12, 1)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  price_vnd = EXCLUDED.price_vnd,
  duration_days = EXCLUDED.duration_days,
  writing_quota = EXCLUDED.writing_quota,
  speaking_quota = EXCLUDED.speaking_quota,
  min_seats = EXCLUDED.min_seats;

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  org_id uuid NULL REFERENCES public.organizations(id) ON DELETE SET NULL,
  plan_id text NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  selected_skill text NULL CHECK (selected_skill IS NULL OR selected_skill IN ('reading', 'listening')),
  seat_count int NOT NULL DEFAULT 1 CHECK (seat_count >= 1),
  writing_quota_total int NOT NULL DEFAULT 0 CHECK (writing_quota_total >= 0),
  writing_quota_used int NOT NULL DEFAULT 0 CHECK (writing_quota_used >= 0),
  speaking_quota_total int NOT NULL DEFAULT 0 CHECK (speaking_quota_total >= 0),
  speaking_quota_used int NOT NULL DEFAULT 0 CHECK (speaking_quota_used >= 0),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'cancelled')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallets (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance_vnd bigint NOT NULL DEFAULT 0 CHECK (balance_vnd >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_vnd bigint NOT NULL,
  balance_after bigint NOT NULL CHECK (balance_after >= 0),
  tx_type text NOT NULL
    CHECK (tx_type IN ('sepay_topup', 'plan_purchase', 'admin_adjustment', 'refund')),
  reference_id text,
  note text,
  created_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE CHECK (order_code ~ '^GRN[A-Z0-9]{8}$'),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_type text NOT NULL CHECK (order_type IN ('plan_checkout', 'wallet_topup')),
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_amount_vnd bigint NOT NULL CHECK (total_amount_vnd > 0),
  paid_amount_vnd bigint NOT NULL DEFAULT 0 CHECK (paid_amount_vnd >= 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'underpaid', 'expired', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz NULL
);

CREATE TABLE IF NOT EXISTS public.sepay_transactions (
  id bigserial PRIMARY KEY,
  sepay_id bigint NOT NULL UNIQUE,
  gateway text,
  transaction_date timestamptz,
  account_number text,
  sub_account text,
  code text,
  transfer_type text NOT NULL,
  transfer_amount bigint NOT NULL CHECK (transfer_amount >= 0),
  accumulated bigint,
  content text,
  reference_code text,
  matched_order_id uuid NULL REFERENCES public.orders(id) ON DELETE SET NULL,
  raw_payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. GITHUB-SYNCED EXAM CONTENT & STRICT ANSWER ISOLATION
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.github_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id text NOT NULL UNIQUE,
  commit_sha text NOT NULL,
  pusher text,
  files_added int NOT NULL DEFAULT 0,
  files_modified int NOT NULL DEFAULT 0,
  files_removed int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'processing'
    CHECK (status IN ('processing', 'success', 'partial_error', 'failed')),
  error_details jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  source_path text NOT NULL,
  commit_sha text NOT NULL,
  exam_type text NOT NULL DEFAULT 'academic'
    CHECK (exam_type IN ('academic', 'general_training')),
  category text NOT NULL DEFAULT 'full_mock'
    CHECK (category IN ('full_mock', 'practice_set', 'forecast_2026')),
  skills_available text[] NOT NULL DEFAULT '{}',
  difficulty text NOT NULL DEFAULT 'medium'
    CHECK (difficulty IN ('easy', 'medium', 'hard')),
  is_free_preview boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  skill text NOT NULL CHECK (skill IN ('listening', 'reading', 'writing', 'speaking')),
  part_number int NOT NULL CHECK (part_number >= 1 AND part_number <= 4),
  title text NOT NULL,
  duration_seconds int NOT NULL CHECK (duration_seconds > 0),
  audio_url text NULL,
  -- Public student-facing schema ONLY (passages, prompts, question UI, NEVER answer keys)
  content_json jsonb NOT NULL,
  UNIQUE (exam_id, skill, part_number)
);

-- STRICTLY SERVER-SIDE ONLY (RLS denies all anon & authenticated access)
CREATE TABLE IF NOT EXISTS public.exam_answer_keys (
  section_id uuid PRIMARY KEY REFERENCES public.exam_sections(id) ON DELETE CASCADE,
  commit_sha text NOT NULL,
  answers_json jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. EXAM ATTEMPTS, PROCTORING, AI GRADING & ADMIN AUDIT
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  org_id uuid NULL REFERENCES public.organizations(id) ON DELETE SET NULL,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE RESTRICT,
  content_commit_sha text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('practice', 'full_test')),
  skills_selected text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'submitted', 'grading', 'completed', 'auto_submitted_violation')),
  started_at timestamptz NOT NULL DEFAULT now(),
  server_deadline_at timestamptz NULL,
  submitted_at timestamptz NULL,
  user_answers_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  highlights_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  scores_json jsonb NULL,
  overall_band numeric(2,1) NULL CHECK (overall_band IS NULL OR (overall_band >= 0.0 AND overall_band <= 9.0))
);

CREATE TABLE IF NOT EXISTS public.exam_violation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  violation_type text NOT NULL
    CHECK (violation_type IN ('exit_fullscreen', 'tab_switch', 'window_blur', 'devtools_attempt')),
  strike_number int NOT NULL CHECK (strike_number >= 1 AND strike_number <= 3),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_grading_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill text NOT NULL CHECK (skill IN ('writing', 'speaking')),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  provider_used text,
  model_used text,
  prompt_tokens int NOT NULL DEFAULT 0,
  completion_tokens int NOT NULL DEFAULT 0,
  audio_seconds int NOT NULL DEFAULT 0,
  avatar_seconds int NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(10,5) NOT NULL DEFAULT 0,
  result_json jsonb NULL,
  error_message text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz NULL
);

CREATE TABLE IF NOT EXISTS public.org_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  mode text NOT NULL DEFAULT 'full_test' CHECK (mode IN ('practice', 'full_test')),
  due_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  target_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  before_json jsonb NULL,
  after_json jsonb NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. MANDATORY INDEXES (RLS COLUMNS, FOREIGN KEYS & LOOKUPS)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON public.organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON public.org_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON public.org_members(org_id);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_org_id ON public.subscriptions(org_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status_expires ON public.subscriptions(status, expires_at);

CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user_id ON public.wallet_ledger(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_order_code ON public.orders(order_code);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);

CREATE INDEX IF NOT EXISTS idx_sepay_tx_sepay_id ON public.sepay_transactions(sepay_id);
CREATE INDEX IF NOT EXISTS idx_sepay_tx_matched_order ON public.sepay_transactions(matched_order_id);

CREATE INDEX IF NOT EXISTS idx_exams_published ON public.exams(is_published, category);
CREATE INDEX IF NOT EXISTS idx_exam_sections_exam_skill ON public.exam_sections(exam_id, skill, part_number);

CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_id ON public.exam_attempts(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_org_id ON public.exam_attempts(org_id);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_exam_id ON public.exam_attempts(exam_id);

CREATE INDEX IF NOT EXISTS idx_exam_violations_attempt_id ON public.exam_violation_logs(attempt_id);
CREATE INDEX IF NOT EXISTS idx_exam_violations_user_id ON public.exam_violation_logs(user_id);

CREATE INDEX IF NOT EXISTS idx_ai_grading_jobs_attempt_id ON public.ai_grading_jobs(attempt_id);
CREATE INDEX IF NOT EXISTS idx_ai_grading_jobs_user_id ON public.ai_grading_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_grading_jobs_status ON public.ai_grading_jobs(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_assignments_org_id ON public.org_assignments(org_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. AUTH TRIGGER: AUTO-PROVISION PROFILE & WALLET ON SIGNUP
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.wallets (user_id, balance_vnd)
  VALUES (NEW.id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable Supabase Realtime for instant SePay order confirmation (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
END;
$$;
