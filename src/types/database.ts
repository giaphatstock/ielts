export type UserRole = "student" | "org_admin" | "content_manager" | "super_admin";
export type ExamSkill = "listening" | "reading" | "writing" | "speaking";
export type ExamType = "academic" | "general_training";
export type ExamCategory = "full_mock" | "practice_set" | "forecast_2026";
export type ExamMode = "practice" | "full_test";
export type AttemptStatus =
  | "in_progress"
  | "submitted"
  | "grading"
  | "completed"
  | "auto_submitted_violation";
export type ViolationType =
  | "exit_fullscreen"
  | "tab_switch"
  | "window_blur"
  | "devtools_attempt";
export type OrderStatus = "pending" | "paid" | "underpaid" | "expired" | "cancelled";
export type WalletTxType = "sepay_topup" | "plan_purchase" | "admin_adjustment" | "refund";

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: UserRole;
  target_band: number | null;
  theme_preference: "light" | "dark" | "eye-care";
  locale_preference: "vi" | "en";
  is_banned: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrganizationRow {
  id: string;
  name: string;
  owner_id: string;
  seat_limit: number;
  invite_code: string;
  status: "active" | "expired" | "suspended";
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface OrgMemberRow {
  org_id: string;
  user_id: string;
  role: "teacher" | "student";
  joined_at: string;
}

export interface PlanRow {
  id: "single_skill" | "classroom" | "individual";
  name: string;
  price_vnd: number;
  duration_days: number;
  writing_quota: number;
  speaking_quota: number;
  min_seats: number;
  created_at: string;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  org_id: string | null;
  plan_id: "single_skill" | "classroom" | "individual";
  selected_skill: "reading" | "listening" | null;
  seat_count: number;
  writing_quota_total: number;
  writing_quota_used: number;
  speaking_quota_total: number;
  speaking_quota_used: number;
  status: "active" | "expired" | "cancelled";
  starts_at: string;
  expires_at: string;
  created_at: string;
}

export interface WalletRow {
  user_id: string;
  balance_vnd: number;
  updated_at: string;
}

export interface WalletLedgerRow {
  id: string;
  user_id: string;
  amount_vnd: number;
  balance_after: number;
  tx_type: WalletTxType;
  reference_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface OrderRow {
  id: string;
  order_code: string;
  user_id: string;
  order_type: "plan_checkout" | "wallet_topup";
  items_json: unknown;
  total_amount_vnd: number;
  paid_amount_vnd: number;
  status: OrderStatus;
  created_at: string;
  paid_at: string | null;
}

export interface SepayTransactionRow {
  id: number;
  sepay_id: number;
  gateway: string | null;
  transaction_date: string | null;
  account_number: string | null;
  sub_account: string | null;
  code: string | null;
  transfer_type: string;
  transfer_amount: number;
  accumulated: number | null;
  content: string | null;
  reference_code: string | null;
  matched_order_id: string | null;
  raw_payload: Record<string, unknown>;
  processed_at: string;
}

export interface GithubSyncLogRow {
  id: string;
  delivery_id: string;
  commit_sha: string;
  pusher: string | null;
  files_added: number;
  files_modified: number;
  files_removed: number;
  status: "processing" | "success" | "partial_error" | "failed";
  error_details: unknown;
  created_at: string;
}

export interface ExamRow {
  id: string;
  slug: string;
  title: string;
  source_path: string;
  commit_sha: string;
  exam_type: ExamType;
  category: ExamCategory;
  skills_available: ExamSkill[];
  difficulty: "easy" | "medium" | "hard";
  is_free_preview: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExamSectionRow {
  id: string;
  exam_id: string;
  skill: ExamSkill;
  part_number: number;
  title: string;
  duration_seconds: number;
  audio_url: string | null;
  content_json: Record<string, unknown>;
}

export interface ExamAnswerKeyRow {
  section_id: string;
  commit_sha: string;
  answers_json: Record<string, unknown>;
  updated_at: string;
}

export interface ExamAttemptRow {
  id: string;
  user_id: string;
  org_id: string | null;
  exam_id: string;
  content_commit_sha: string;
  mode: ExamMode;
  skills_selected: ExamSkill[];
  status: AttemptStatus;
  started_at: string;
  server_deadline_at: string | null;
  submitted_at: string | null;
  user_answers_json: Record<string, unknown>;
  highlights_json: unknown[];
  scores_json: Record<string, unknown> | null;
  overall_band: number | null;
}

export interface ExamViolationLogRow {
  id: string;
  attempt_id: string;
  user_id: string;
  violation_type: ViolationType;
  strike_number: number;
  occurred_at: string;
}

export interface AiGradingJobRow {
  id: string;
  attempt_id: string;
  user_id: string;
  skill: "writing" | "speaking";
  status: "queued" | "processing" | "completed" | "failed";
  provider_used: string | null;
  model_used: string | null;
  prompt_tokens: number;
  completion_tokens: number;
  audio_seconds: number;
  avatar_seconds: number;
  estimated_cost_usd: number;
  result_json: Record<string, unknown> | null;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface AdminAuditLogRow {
  id: string;
  admin_id: string;
  action: string;
  target_user_id: string | null;
  before_json: Record<string, unknown> | null;
  after_json: Record<string, unknown> | null;
  reason: string;
  created_at: string;
}

export interface ConsumeQuotaRpcResult {
  allowed: boolean;
  subscription_id: string | null;
  remaining: number;
  error?: string;
}
