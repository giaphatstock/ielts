"use client";

import React, { useState } from "react";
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

const REVENUE_TREND = [
  { month: "T1", revenue: 42_500_000, aiCogs: 0 },
  { month: "T2", revenue: 58_900_000, aiCogs: 0 },
  { month: "T3", revenue: 74_200_000, aiCogs: 0 },
  { month: "T4", revenue: 96_800_000, aiCogs: 0 },
  { month: "T5", revenue: 118_400_000, aiCogs: 0 },
  { month: "T6", revenue: 145_600_000, aiCogs: 0 },
];

const SAMPLE_USERS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "minhanh.nguyen@gmail.com",
    full_name: "Nguyễn Minh Anh",
    role: "student",
    plan: "Individual",
    wallet_vnd: 350_000,
    writing_left: "12 / 16",
    speaking_left: "9 / 12",
    is_banned: false,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "teacher.linh@ieltspro.vn",
    full_name: "Trần Thùy Linh",
    role: "org_admin",
    plan: "Classroom (25 seats)",
    wallet_vnd: 1_200_000,
    writing_left: "8 / 8",
    speaking_left: "4 / 4",
    is_banned: false,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    email: "khanhduy.le@outlook.com",
    full_name: "Lê Khánh Duy",
    role: "student",
    plan: "Single Skill (Reading)",
    wallet_vnd: 50_000,
    writing_left: "0 / 0",
    speaking_left: "0 / 0",
    is_banned: false,
  },
];

const SAMPLE_SEPAY = [
  {
    sepay_id: 904821,
    order_code: "GRN8K4P9M2X",
    gateway: "MBBank",
    amount: 599_000,
    status: "matched",
    date: "2026-12-25 14:22",
    raw: { id: 904821, transferType: "in", transferAmount: 599000, content: "GRN8K4P9M2X" },
  },
  {
    sepay_id: 904822,
    order_code: "GRN7Q2W5N8L",
    gateway: "Vietcombank",
    amount: 6_000_000,
    status: "matched",
    date: "2026-12-25 15:05",
    raw: { id: 904822, transferType: "in", transferAmount: 6000000, content: "GRN7Q2W5N8L" },
  },
  {
    sepay_id: 904825,
    order_code: "GRN3Z9C1V4B",
    gateway: "Techcombank",
    amount: 450_000,
    status: "underpaid",
    date: "2026-12-25 16:40",
    raw: { id: 904825, transferType: "in", transferAmount: 450000, content: "GRN3Z9C1V4B" },
  },
];

const SAMPLE_CLASSROOMS = [
  {
    id: "org-1",
    name: "IELTS Fighter Hanoi — Class 7.5A",
    owner: "teacher.linh@ieltspro.vn",
    invite_code: "CLS-9A4F2B1C",
    used: 22,
    limit: 25,
    expires: "2027-01-24",
  },
  {
    id: "org-2",
    name: "Saigon Academic Academy — Intensive",
    owner: "director@saigonielts.edu.vn",
    invite_code: "CLS-7E1D8C3A",
    used: 38,
    limit: 40,
    expires: "2027-02-10",
  },
];

const SAMPLE_JOBS = [
  {
    id: "job-1",
    user: "minhanh.nguyen@gmail.com",
    skill: "writing",
    provider: "gemini",
    model: "gemini-3.8-flash",
    status: "completed",
    costUsd: 0,
    latency: "3.4s",
  },
  {
    id: "job-2",
    user: "khanhduy.le@outlook.com",
    skill: "speaking",
    provider: "groq",
    model: "whisper-large-v3-turbo + gemini-3.8-flash",
    status: "failed",
    costUsd: 0,
    latency: "timeout",
  },
];

export function AdminPortalClient({
  syncedExams,
}: {
  syncedExams: {
    slug: string;
    title: string;
    category: string;
    commit_sha: string;
    is_free_preview: boolean;
  }[];
}) {
  const { locale } = useLanguage();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [userSearch, setUserSearch] = useState("");
  const [txFilter, setTxFilter] = useState<"all" | "matched" | "underpaid">("all");
  const [selectedUser, setSelectedUser] = useState<(typeof SAMPLE_USERS)[0] | null>(null);
  const [walletDelta, setWalletDelta] = useState(0);
  const [writingDelta, setWritingDelta] = useState(0);
  const [speakingDelta, setSpeakingDelta] = useState(0);
  const [extendDays, setExtendDays] = useState(0);
  const [auditReason, setAuditReason] = useState("");
  const [adjustStatus, setAdjustStatus] = useState<string | null>(null);
  const [syncingGitHub, setSyncingGitHub] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [inspectPayload, setInspectPayload] = useState<Record<string, unknown> | null>(null);

  const tabs: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
    { id: "overview", label: locale === "vi" ? "Tổng quan & Biên lợi nhuận" : "Overview & Margin", icon: BarChart3 },
    { id: "finance", label: "SePay & Finance", icon: CreditCard },
    { id: "users", label: locale === "vi" ? "Người dùng & Quota" : "Users & Quotas", icon: Users },
    { id: "classrooms", label: "B2B Classrooms", icon: Building2 },
    { id: "exams", label: "GitHub Exam Sync", icon: GitBranch },
    { id: "monitoring", label: "Proctoring & AI Jobs", icon: ShieldAlert },
  ];

  const handleForceGitHubSync = async () => {
    setSyncingGitHub(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/admin/github/sync", { method: "POST" });
      const data = await res.json();
      setSyncMessage(
        res.ok
          ? `Đồng bộ thành công (${(data.syncedExams ?? []).length} đề).`
          : data.error ?? "Chưa cấu hình GITHUB_TOKEN / GITHUB_REPO."
      );
    } catch {
      setSyncMessage("Không thể kết nối GitHub Sync API.");
    } finally {
      setSyncingGitHub(false);
    }
  };

  const handleAdjustUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setAdjustStatus(null);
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
    const data = await res.json();
    setAdjustStatus(
      res.ok
        ? "Đã cập nhật & ghi Admin Audit Log thành công."
        : data.error ?? "Lỗi cập nhật."
    );
  };

  const handleRetryJob = async (jobId: string) => {
    setRetryingJobId(jobId);
    await fetch(`/api/admin/jobs/${jobId}/retry`, { method: "POST" }).catch(() => {});
    setTimeout(() => setRetryingJobId(null), 600);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            SUPER-ADMIN OPERATIONS CONSOLE
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            GREEN IELTS Command Center
          </h1>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/30 bg-brand-soft px-3.5 py-1 font-mono text-xs font-semibold text-brand">
          Free-Tier AI COGS: $0.00 · Gross Margin ~99.2%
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

      {/* MODULE 1: EXECUTIVE OVERVIEW & MARGIN MONITOR */}
      {activeTab === "overview" && (
        <div className="mt-8 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Doanh thu tháng (VND)", value: formatVND(145_600_000), sub: "+22.9% MoM" },
              { label: "Gói đang hoạt động", value: "184", sub: "112 Individual · 48 Single · 24 Classroom" },
              { label: "Chi phí AI Grading (USD)", value: "$0.00", sub: "100% Free-Tier Router (Gemini/Groq)" },
              { label: "Biên lợi nhuận gộp", value: "99.2%", sub: "1 giao dịch SePay underpaid cần kiểm" },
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
              Revenue (VND) vs. AI Grading COGS Trend
            </h2>
            <div className="mt-6 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={REVENUE_TREND}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="month" stroke="var(--text-subtle)" fontSize={12} />
                  <YAxis
                    stroke="var(--text-subtle)"
                    fontSize={12}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000)}M`}
                  />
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
          </div>
        </div>
      )}

      {/* MODULE 2: SEPAY TRANSACTIONS & FINANCE LEDGER */}
      {activeTab === "finance" && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(["all", "matched", "underpaid"] as const).map((f) => (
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
          </div>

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
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {SAMPLE_SEPAY.filter(
                  (tx) => txFilter === "all" || tx.status === txFilter
                ).map((tx) => (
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
                        Raw JSON
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
                  Close ✕
                </button>
              </div>
              <pre className="mt-3 overflow-auto rounded-xl bg-surface p-4 font-mono text-xs text-ink-muted">
                {JSON.stringify(inspectPayload, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* MODULE 3: USER & QUOTA MANAGEMENT (AUDITED RPC) */}
      {activeTab === "users" && (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by email or name..."
                className="h-10 w-full rounded-xl border border-border-subtle bg-surface pl-9 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-3">
              {SAMPLE_USERS.filter(
                (u) =>
                  u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
                  u.full_name.toLowerCase().includes(userSearch.toLowerCase())
              ).map((u) => (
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
                      {u.plan} · Wallet: {formatVND(u.wallet_vnd)} · W: {u.writing_left} · S: {u.speaking_left}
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
                    Adjust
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
                Audited Wallet & Quota Adjustment
              </h3>
              {!selectedUser ? (
                <p className="text-xs text-ink-muted">
                  Select a user on the left to adjust Wallet VND, Writing/Speaking AI quotas, or Subscription expiry (logged via `rpc_admin_adjust_user`).
                </p>
              ) : (
                <>
                  <p className="rounded-lg bg-brand-soft/60 px-3 py-2 text-xs font-medium text-brand">
                    Target: {selectedUser.full_name} ({selectedUser.email})
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-ink-muted">Wallet Delta (VND)</label>
                      <input
                        type="number"
                        value={walletDelta}
                        onChange={(e) => setWalletDelta(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-2.5 font-mono text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-ink-muted">Extend Days</label>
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
                      Mandatory Audit Reason *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={auditReason}
                      onChange={(e) => setAuditReason(e.target.value)}
                      placeholder="VD: Bù lượt chấm lỗi mạng / Đối soát SePay thủ công"
                      className="mt-1 h-9 w-full rounded-lg border border-border-subtle bg-canvas px-3 text-xs text-ink"
                    />
                  </div>
                  {adjustStatus && (
                    <p className="text-xs font-medium text-brand">{adjustStatus}</p>
                  )}
                  <button
                    type="submit"
                    className="h-10 w-full rounded-xl bg-brand text-xs font-semibold text-on-brand hover:bg-brand-hover cursor-pointer"
                  >
                    Apply Audited Change
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* MODULE 4: B2B CLASSROOMS */}
      {activeTab === "classrooms" && (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {SAMPLE_CLASSROOMS.map((org) => {
            const pct = Math.round((org.used / org.limit) * 100);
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
                    <span>Seat Utilization (min 20)</span>
                    <span className="font-mono font-bold text-ink">
                      {org.used} / {org.limit} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                <p className="font-mono text-[11px] text-ink-subtle">
                  Expires: {org.expires} · 8W / 4S per student / month
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* MODULE 5: GITHUB EXAM BANK & SYNC CONSOLE */}
      {activeTab === "exams" && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                GitHub Content Repository Sync
              </h3>
              <p className="text-xs text-ink-muted">
                Webhook: <code className="font-mono text-brand">/api/webhooks/github</code> (HMAC-SHA256 + Next.js after())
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

          <div className="space-y-3">
            {syncedExams.map((exam) => (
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

      {/* MODULE 6: PROCTORING & AI JOB MONITOR */}
      {activeTab === "monitoring" && (
        <div className="mt-8 space-y-5">
          <div className="rounded-2xl border border-border-subtle bg-surface p-6">
            <h3 className="font-display text-base font-bold text-ink">
              AI Grading Jobs Monitor (Free Multi-Provider Router)
            </h3>
            <div className="mt-4 space-y-3">
              {SAMPLE_JOBS.map((job) => (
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
                      {job.provider} ({job.model}) · Latency: {job.latency} · Cost: $
                      {job.costUsd.toFixed(4)}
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
                          failed
                        </span>
                        <button
                          type="button"
                          disabled={retryingJobId === job.id}
                          onClick={() => void handleRetryJob(job.id)}
                          className="rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-on-brand cursor-pointer"
                        >
                          {retryingJobId === job.id
                            ? "Retrying..."
                            : "Retry Failed Job"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
