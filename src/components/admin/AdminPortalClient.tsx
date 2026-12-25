"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  Users,
  Building2,
  GitBranch,
  ShieldAlert,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  Sliders,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatVND, cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";

type AdminTab =
  | "overview"
  | "finance"
  | "users"
  | "classrooms"
  | "exams"
  | "monitoring";

export interface AdminUserItem {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_banned: boolean;
  wallet_vnd: number;
  plan: string;
  writing_left: string;
  speaking_left: string;
}

export interface AdminPortalData {
  kpis: {
    totalRevenueVnd: number;
    activeSubscriptions: number;
    totalUsers: number;
    totalAiCostUsd: number;
    underpaidCount: number;
  };
  revenueTrend: { month: string; revenue: number }[];
  users: AdminUserItem[];
  sepayTransactions: {
    sepay_id: number;
    order_code: string;
    gateway: string;
    amount: number;
    status: string;
    date: string;
    raw: Record<string, unknown>;
  }[];
  classrooms: {
    id: string;
    name: string;
    owner: string;
    invite_code: string;
    used: number;
    limit: number;
    expires: string;
  }[];
  syncedExams: {
    slug: string;
    title: string;
    category: string;
    commit_sha: string;
    is_free_preview: boolean;
    is_published: boolean;
  }[];
  syncLogs: {
    id: string;
    commit_sha: string;
    pusher: string;
    status: string;
    files_modified: number;
    created_at: string;
  }[];
  aiJobs: {
    id: string;
    user: string;
    skill: string;
    provider: string;
    model: string;
    status: string;
    costUsd: number;
    created_at: string;
  }[];
  violations: {
    id: string;
    user: string;
    violation_type: string;
    strike_number: number;
    occurred_at: string;
  }[];
}

export function AdminPortalClient({ data }: { data: AdminPortalData }) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [userSearch, setUserSearch] = useState("");
  const [txFilter, setTxFilter] = useState<"all" | "matched" | "underpaid" | "unmatched">("all");
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [walletDelta, setWalletDelta] = useState(0);
  const [writingDelta, setWritingDelta] = useState(0);
  const [speakingDelta, setSpeakingDelta] = useState(0);
  const [extendDays, setExtendDays] = useState(0);
  const [auditReason, setAuditReason] = useState("");
  const [adjustStatus, setAdjustStatus] = useState<string | null>(null);
  const [submittingAdjust, setSubmittingAdjust] = useState(false);
  const [syncingGitHub, setSyncingGitHub] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [aiTopic, setAiTopic] = useState("");
  const [generatingAiExam, setGeneratingAiExam] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [inspectPayload, setInspectPayload] = useState<Record<string, unknown> | null>(null);

  const tabs: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
    { id: "overview", label: locale === "vi" ? "Tổng quan & Doanh thu" : "Overview & Revenue", icon: BarChart3 },
    { id: "finance", label: `SePay (${data.sepayTransactions.length})`, icon: CreditCard },
    { id: "users", label: `${locale === "vi" ? "Người dùng" : "Users"} (${data.users.length})`, icon: Users },
    { id: "classrooms", label: `Classrooms (${data.classrooms.length})`, icon: Building2 },
    { id: "exams", label: `GitHub Exams (${data.syncedExams.length})`, icon: GitBranch },
    { id: "monitoring", label: `Jobs & Proctoring (${data.aiJobs.length})`, icon: ShieldAlert },
  ];

  const handleForceGitHubSync = async () => {
    setSyncingGitHub(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/admin/github/sync", { method: "POST" });
      const resJson = await res.json();
      setSyncMessage(
        res.ok
          ? `Đồng bộ thành công (${(resJson.syncedExams ?? []).length} đề).`
          : resJson.error ?? "Chưa cấu hình GITHUB_TOKEN."
      );
      if (res.ok) router.refresh();
    } catch {
      setSyncMessage("Không thể kết nối GitHub Sync API.");
    } finally {
      setSyncingGitHub(false);
    }
  };

  const handleAdjustUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSubmittingAdjust(true);
    setAdjustStatus(null);
    try {
      const res = await fetch("/api/admin/users/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_user_id: selectedUser.id,
          wallet_delta_vnd: walletDelta,
          writing_quota_delta: writingDelta,
          speaking_quota_delta: speakingDelta,
          extend_days: extendDays,
          reason: auditReason,
        }),
      });
      const resJson = await res.json();
      if (res.ok) {
        setAdjustStatus("Đã cập nhật dữ liệu thật trên Supabase & ghi Audit Log!");
        setWalletDelta(0);
        setWritingDelta(0);
        setSpeakingDelta(0);
        setExtendDays(0);
        setAuditReason("");
        router.refresh();
      } else {
        setAdjustStatus(resJson.error ?? "Lỗi cập nhật.");
      }
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const handleGenerateAiExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    setGeneratingAiExam(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/admin/exams/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: aiTopic.trim(),
          category: "forecast_2026",
          difficulty: "medium",
        }),
      });
      const resJson = await res.json();
      if (res.ok) {
        setSyncMessage(`Đã tạo thành công bộ đề mới: ${resJson.title} (${resJson.slug})`);
        setAiTopic("");
        router.refresh();
      } else {
        setSyncMessage(resJson.error ?? "Không thể tạo đề bằng AI.");
      }
    } finally {
      setGeneratingAiExam(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setRetryingJobId(jobId);
    await fetch(`/api/admin/jobs/${jobId}/retry`, { method: "POST" }).catch(() => {});
    setRetryingJobId(null);
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            SUPER-ADMIN OPERATIONS CONSOLE · LIVE SUPABASE DATA
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            GREEN IELTS Command Center
          </h1>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/30 bg-brand-soft px-3.5 py-1 font-mono text-xs font-semibold text-brand">
          AI COGS: ${data.kpis.totalAiCostUsd.toFixed(4)} · {data.kpis.totalUsers} Users
        </span>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
              activeTab === id
                ? "border-brand bg-brand text-on-brand"
                : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* MODULE 1: EXECUTIVE OVERVIEW */}
      {activeTab === "overview" && (
        <div className="mt-8 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Tổng doanh thu đã thu (VND)", value: formatVND(data.kpis.totalRevenueVnd), sub: "Từ bảng orders (status = paid)" },
              { label: "Tổng người dùng", value: String(data.kpis.totalUsers), sub: `${data.kpis.activeSubscriptions} gói đang hoạt động` },
              { label: "Chi phí AI Grading (USD)", value: `$${data.kpis.totalAiCostUsd.toFixed(4)}`, sub: "100% Free-Tier Router" },
              { label: "Đơn chuyển thiếu (Underpaid)", value: String(data.kpis.underpaidCount), sub: "Cần đối soát SePay" },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-border-subtle bg-surface p-5"
              >
                <p className="text-xs text-ink-muted">{kpi.label}</p>
                <p className="mt-2 font-mono text-2xl font-bold text-ink">
                  {kpi.value}
                </p>
                <p className="mt-1 text-[11px] text-brand">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface p-6">
            <h2 className="font-display text-base font-bold text-ink">
              Biểu đồ Doanh thu thực tế theo tháng (VND)
            </h2>
            {data.revenueTrend.length === 0 ? (
              <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-dashed border-border-subtle bg-canvas text-xs text-ink-muted">
                Chưa có giao dịch thanh toán thành công nào trong bảng orders.
              </div>
            ) : (
              <div className="mt-6 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenueTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="month" stroke="var(--text-subtle)" fontSize={12} />
                    <YAxis stroke="var(--text-subtle)" fontSize={12} />
                    <Tooltip
                      formatter={(val) => formatVND(Number(val))}
                      contentStyle={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                        borderRadius: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#047857"
                      fill="#10b981"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      name="Revenue (VND)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODULE 2: SEPAY FINANCE */}
      {activeTab === "finance" && (
        <div className="mt-8 space-y-5">
          <div className="flex gap-2">
            {(["all", "matched", "underpaid", "unmatched"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setTxFilter(f)}
                className={cn(
                  "rounded-full border px-3.5 py-1 text-xs font-medium capitalize cursor-pointer",
                  txFilter === f
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-border-subtle bg-surface text-ink-muted"
                )}
              >
                {f}
              </button>
            ))}
          </div>

          {data.sepayTransactions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-subtle bg-surface p-10 text-center text-xs text-ink-muted">
              Chưa có giao dịch SePay nào gửi về webhook `/api/webhooks/sepay`.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle bg-canvas text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3">SePay ID</th>
                    <th className="px-4 py-3">Order Code</th>
                    <th className="px-4 py-3">Gateway</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Raw</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.sepayTransactions
                    .filter((tx) => txFilter === "all" || tx.status === txFilter)
                    .map((tx) => (
                      <tr key={tx.sepay_id} className="hover:bg-canvas/50">
                        <td className="px-4 py-3 font-mono text-ink">#{tx.sepay_id}</td>
                        <td className="px-4 py-3 font-mono font-bold text-brand">
                          {tx.order_code}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{tx.gateway}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-ink">
                          {formatVND(tx.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold",
                              tx.status === "matched"
                                ? "bg-brand-soft text-brand"
                                : "bg-warning/15 text-warning"
                            )}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-ink-subtle">{tx.date}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectPayload(tx.raw)}
                            className="rounded-lg border border-border-subtle bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink hover:border-brand cursor-pointer"
                          >
                            JSON
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {inspectPayload && (
            <div className="rounded-2xl border border-border-subtle bg-canvas p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-brand">
                  SePay Webhook Raw Payload
                </span>
                <button
                  type="button"
                  onClick={() => setInspectPayload(null)}
                  className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  Đóng ✕
                </button>
              </div>
              <pre className="mt-3 overflow-auto rounded-xl bg-surface p-4 font-mono text-xs text-ink-muted">
                {JSON.stringify(inspectPayload, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* MODULE 3: REAL USERS & AUDITED QUOTA ADJUSTMENT */}
      {activeTab === "users" && (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Tìm theo email hoặc họ tên..."
                className="h-10 w-full rounded-xl border border-border-subtle bg-surface pl-9 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-3">
              {data.users
                .filter(
                  (u) =>
                    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
                    u.full_name.toLowerCase().includes(userSearch.toLowerCase())
                )
                .map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-ink">
                        {u.full_name}{" "}
                        <span className="ml-1.5 rounded bg-brand-soft px-2 py-0.5 font-mono text-[10px] text-brand">
                          {u.role}
                        </span>
                      </p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                      <p className="mt-1 font-mono text-[11px] text-ink-subtle">
                        {u.plan} · Ví: {formatVND(u.wallet_vnd)} · W: {u.writing_left} · S: {u.speaking_left}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUser(u);
                        setAdjustStatus(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:border-brand cursor-pointer"
                    >
                      <Sliders className="h-3.5 w-3.5 text-brand" />
                      Chỉnh sửa
                    </button>
                  </div>
                ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleAdjustUser}
              className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-4"
            >
              <h3 className="font-display text-base font-bold text-ink">
                Cộng/Trừ Ví & Quota (Có Audit Log)
              </h3>
              {!selectedUser ? (
                <p className="text-xs text-ink-muted">
                  Chọn 1 người dùng thật ở cột bên trái để cộng/trừ Ví VND, Writing/Speaking quota hoặc gia hạn gói qua `rpc_admin_adjust_user`.
                </p>
              ) : (
                <>
                  <p className="rounded-lg bg-brand-soft/60 px-3 py-2 text-xs font-medium text-brand">
                    {selectedUser.full_name} ({selectedUser.email})
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-ink-muted">Cộng/Trừ Ví (VND)</label>
                      <input
                        type="number"
                        value={walletDelta}
                        onChange={(e) => setWalletDelta(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-2.5 font-mono text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-ink-muted">Gia hạn (Ngày)</label>
                      <input
                        type="number"
                        value={extendDays}
                        onChange={(e) => setExtendDays(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-2.5 font-mono text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-ink-muted">Writing Quota (+/-)</label>
                      <input
                        type="number"
                        value={writingDelta}
                        onChange={(e) => setWritingDelta(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-2.5 font-mono text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-ink-muted">Speaking Quota (+/-)</label>
                      <input
                        type="number"
                        value={speakingDelta}
                        onChange={(e) => setSpeakingDelta(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-2.5 font-mono text-xs text-ink"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink">
                      Lý do điều chỉnh (Bắt buộc) *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={auditReason}
                      onChange={(e) => setAuditReason(e.target.value)}
                      placeholder="VD: Cộng tiền nạp thủ công / tặng lượt chấm"
                      className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-3 text-xs text-ink"
                    />
                  </div>
                  {adjustStatus && (
                    <p className="text-xs font-medium text-brand">{adjustStatus}</p>
                  )}
                  <button
                    type="submit"
                    disabled={submittingAdjust}
                    className="h-10 w-full rounded-xl bg-brand text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                  >
                    {submittingAdjust ? "Đang lưu..." : "Xác nhận điều chỉnh"}
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* MODULE 4: B2B CLASSROOMS */}
      {activeTab === "classrooms" && (
        <div className="mt-8">
          {data.classrooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-subtle bg-surface p-10 text-center text-xs text-ink-muted">
              Chưa có lớp học B2B (Classroom) nào được kích hoạt.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {data.classrooms.map((org) => {
                const pct = Math.min(100, Math.round((org.used / Math.max(1, org.limit)) * 100));
                return (
                  <div
                    key={org.id}
                    className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-display text-base font-bold text-ink">
                          {org.name}
                        </h3>
                        <p className="text-xs text-ink-muted">Owner: {org.owner}</p>
                      </div>
                      <span className="rounded-md bg-brand-soft px-2.5 py-1 font-mono text-xs font-bold text-brand">
                        {org.invite_code}
                      </span>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-ink-muted">
                        <span>Ghế đang dùng</span>
                        <span className="font-mono font-bold text-ink">
                          {org.used} / {org.limit} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-canvas">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <p className="font-mono text-[11px] text-ink-subtle">
                      Hết hạn: {org.expires}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODULE 5: GITHUB EXAMS */}
      {activeTab === "exams" && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                Kho đề thi trên Supabase (Đồng bộ GitHub)
              </h3>
              <p className="text-xs text-ink-muted">
                Webhook: <code className="font-mono text-brand">/api/webhooks/github</code>
              </p>
              {syncMessage && (
                <p className="mt-2 text-xs font-medium text-brand">{syncMessage}</p>
              )}
            </div>
            <button
              type="button"
              disabled={syncingGitHub}
              onClick={() => void handleForceGitHubSync()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {syncingGitHub ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Force Full Sync from GitHub
            </button>
          </div>

          <form
            onSubmit={handleGenerateAiExam}
            className="flex flex-col gap-3 rounded-2xl border border-brand/30 bg-brand-soft/30 p-5 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              required
              minLength={3}
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="Nhập chủ đề để AI tự tạo bộ đề IELTS mới (VD: Space Tourism & Renewable Aviation)..."
              className="h-10 flex-1 rounded-xl border border-border-subtle bg-canvas px-3.5 text-xs text-ink focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={generatingAiExam}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {generatingAiExam && <Loader2 className="h-4 w-4 animate-spin" />}
              {generatingAiExam ? "Đang tạo đề..." : "Tạo đề mới bằng AI (Free)"}
            </button>
          </form>

          <div className="space-y-3">
            {data.syncedExams.map((exam) => (
              <div
                key={exam.slug}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-4"
              >
                <div>
                  <p className="font-display text-sm font-bold text-ink">
                    {exam.title}
                  </p>
                  <p className="font-mono text-[11px] text-ink-subtle">
                    slug: {exam.slug} · category: {exam.category} · commit: #{exam.commit_sha}
                  </p>
                </div>
                <span className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand">
                  {exam.is_free_preview ? "Published · Free Preview" : "Published"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 6: PROCTORING & AI JOBS */}
      {activeTab === "monitoring" && (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border-subtle bg-surface p-6">
            <h3 className="font-display text-base font-bold text-ink">
              AI Grading Jobs ({data.aiJobs.length})
            </h3>
            {data.aiJobs.length === 0 ? (
              <p className="mt-4 text-xs text-ink-muted">
                Chưa có lượt chấm Writing/Speaking AI nào.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {data.aiJobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas p-4 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">
                        {job.user} ·{" "}
                        <span className="uppercase text-brand">{job.skill}</span>
                      </p>
                      <p className="font-mono text-[11px] text-ink-subtle">
                        {job.provider} ({job.model}) · {job.created_at}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {job.status === "completed" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-brand font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          completed
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2.5 py-1 text-danger font-semibold">
                            <XCircle className="h-3.5 w-3.5" />
                            {job.status}
                          </span>
                          <button
                            type="button"
                            disabled={retryingJobId === job.id}
                            onClick={() => void handleRetryJob(job.id)}
                            className="rounded-lg bg-brand px-3 py-1 text-[11px] font-semibold text-on-brand cursor-pointer"
                          >
                            Retry
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface p-6">
            <h3 className="font-display text-base font-bold text-ink">
              Lịch sử vi phạm 3-Strike ({data.violations.length})
            </h3>
            {data.violations.length === 0 ? (
              <p className="mt-4 text-xs text-ink-muted">
                Chưa ghi nhận cảnh báo gian lận nào.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.violations.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">{v.user}</p>
                      <p className="font-mono text-[11px] text-ink-subtle">
                        {v.violation_type} · {v.occurred_at}
                      </p>
                    </div>
                    <span className="rounded-full bg-danger/10 px-2.5 py-0.5 font-mono font-bold text-danger">
                      Strike {v.strike_number}/3
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
