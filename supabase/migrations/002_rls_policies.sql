-- ============================================================================
-- GREEN IELTS — 002_rls_policies.sql
-- Strict Row Level Security (using (select auth.uid()) for optimal query plans)
-- ============================================================================

-- Helper function: check if current user is super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'super_admin'
  );
$$;

-- Helper function: check if current user is org teacher/owner
CREATE OR REPLACE FUNCTION public.is_org_teacher(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = p_org_id AND o.owner_id = (SELECT auth.uid())
  ) OR EXISTS (
    SELECT 1 FROM public.org_members m
    WHERE m.org_id = p_org_id
      AND m.user_id = (SELECT auth.uid())
      AND m.role = 'teacher'
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sepay_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.github_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_violation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_grading_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- PROFILES
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (
    id = (SELECT auth.uid())
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.org_members m
      WHERE m.user_id = profiles.id AND public.is_org_teacher(m.org_id)
    )
  );

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = (SELECT auth.uid()))
  WITH CHECK (
    id = (SELECT auth.uid())
    -- Prevent self-escalation of role or unbanning
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid()))
    AND is_banned = (SELECT p.is_banned FROM public.profiles p WHERE p.id = (SELECT auth.uid()))
  );

-- ----------------------------------------------------------------------------
-- ORGANIZATIONS & ORG_MEMBERS
-- ----------------------------------------------------------------------------
CREATE POLICY "organizations_select_member_or_admin"
  ON public.organizations FOR SELECT
  USING (
    owner_id = (SELECT auth.uid())
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.org_members m
      WHERE m.org_id = organizations.id AND m.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "organizations_update_owner_or_admin"
  ON public.organizations FOR UPDATE
  USING (owner_id = (SELECT auth.uid()) OR public.is_super_admin());

CREATE POLICY "org_members_select_org_or_self"
  ON public.org_members FOR SELECT
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_org_teacher(org_id)
    OR public.is_super_admin()
  );

CREATE POLICY "org_members_manage_teacher_or_admin"
  ON public.org_members FOR ALL
  USING (public.is_org_teacher(org_id) OR public.is_super_admin())
  WITH CHECK (public.is_org_teacher(org_id) OR public.is_super_admin());

-- ----------------------------------------------------------------------------
-- PLANS (Public Read)
-- ----------------------------------------------------------------------------
CREATE POLICY "plans_public_read"
  ON public.plans FOR SELECT
  USING (true);

-- ----------------------------------------------------------------------------
-- SUBSCRIPTIONS, WALLETS, LEDGER, ORDERS
-- ----------------------------------------------------------------------------
CREATE POLICY "subscriptions_select_own_or_teacher_or_admin"
  ON public.subscriptions FOR SELECT
  USING (
    user_id = (SELECT auth.uid())
    OR (org_id IS NOT NULL AND public.is_org_teacher(org_id))
    OR public.is_super_admin()
  );

CREATE POLICY "wallets_select_own_or_admin"
  ON public.wallets FOR SELECT
  USING (user_id = (SELECT auth.uid()) OR public.is_super_admin());

CREATE POLICY "wallet_ledger_select_own_or_admin"
  ON public.wallet_ledger FOR SELECT
  USING (user_id = (SELECT auth.uid()) OR public.is_super_admin());

CREATE POLICY "orders_select_own_or_admin"
  ON public.orders FOR SELECT
  USING (user_id = (SELECT auth.uid()) OR public.is_super_admin());

CREATE POLICY "orders_insert_own"
  ON public.orders FOR INSERT
  WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'pending');

-- ----------------------------------------------------------------------------
-- SEPAY TRANSACTIONS, GITHUB SYNC LOGS & ADMIN AUDIT LOGS (Super Admin Only)
-- ----------------------------------------------------------------------------
CREATE POLICY "sepay_transactions_admin_only"
  ON public.sepay_transactions FOR SELECT
  USING (public.is_super_admin());

CREATE POLICY "github_sync_logs_admin_only"
  ON public.github_sync_logs FOR SELECT
  USING (public.is_super_admin());

CREATE POLICY "admin_audit_logs_admin_only"
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- EXAMS & SECTIONS (Published Read) + ANSWER KEYS (DENY ALL!)
-- ----------------------------------------------------------------------------
CREATE POLICY "exams_select_published_or_admin"
  ON public.exams FOR SELECT
  USING (is_published = true OR public.is_super_admin());

CREATE POLICY "exam_sections_select_published_or_admin"
  ON public.exam_sections FOR SELECT
  USING (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.exams e
      WHERE e.id = exam_sections.exam_id AND e.is_published = true
    )
  );

-- IMPORTANT: exam_answer_keys has RLS ENABLED and ZERO policies.
-- Both `anon` and `authenticated` roles are strictly DENIED all access.
-- Only backend API routes using `service_role` can read or write answer keys.

-- ----------------------------------------------------------------------------
-- EXAM ATTEMPTS, VIOLATION LOGS, AI GRADING JOBS & ASSIGNMENTS
-- ----------------------------------------------------------------------------
CREATE POLICY "exam_attempts_select_own_teacher_admin"
  ON public.exam_attempts FOR SELECT
  USING (
    user_id = (SELECT auth.uid())
    OR (org_id IS NOT NULL AND public.is_org_teacher(org_id))
    OR public.is_super_admin()
  );

CREATE POLICY "exam_attempts_insert_own"
  ON public.exam_attempts FOR INSERT
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "exam_attempts_update_own_in_progress"
  ON public.exam_attempts FOR UPDATE
  USING (user_id = (SELECT auth.uid()) AND status = 'in_progress')
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "exam_violation_logs_select_own_teacher_admin"
  ON public.exam_violation_logs FOR SELECT
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.exam_attempts a
      WHERE a.id = exam_violation_logs.attempt_id
        AND a.org_id IS NOT NULL
        AND public.is_org_teacher(a.org_id)
    )
  );

CREATE POLICY "exam_violation_logs_insert_own"
  ON public.exam_violation_logs FOR INSERT
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "ai_grading_jobs_select_own_or_admin"
  ON public.ai_grading_jobs FOR SELECT
  USING (user_id = (SELECT auth.uid()) OR public.is_super_admin());

CREATE POLICY "org_assignments_select_member_or_admin"
  ON public.org_assignments FOR SELECT
  USING (
    public.is_super_admin()
    OR public.is_org_teacher(org_id)
    OR EXISTS (
      SELECT 1 FROM public.org_members m
      WHERE m.org_id = org_assignments.org_id AND m.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "org_assignments_manage_teacher_or_admin"
  ON public.org_assignments FOR ALL
  USING (public.is_org_teacher(org_id) OR public.is_super_admin())
  WITH CHECK (public.is_org_teacher(org_id) OR public.is_super_admin());
