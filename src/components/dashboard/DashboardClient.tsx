"use client";

import React from "react";
import Link from "next/link";
import {
  Wallet,
  Sparkles,
  BookOpen,
  PenTool,
  Mic,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatVND } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";

export interface DashboardData {
  fullName: string;
  email: string;
  planName: string;
  daysLeft: number;
  writingRemaining: number;
  writingTotal: number;
  speakingRemaining: number;
  speakingTotal: number;
  walletBalanceVnd: number;
  bandHistory: { test: string; band: number }[];
}

export function DashboardClient({ data }: { data: DashboardData }) {
  const { locale } = useLanguage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            STUDENT WORKSPACE · {data.email}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-ink">
            {locale === "vi"
              ? `Xin chào, ${data.fullName}`
              : `Welcome back, ${data.fullName}`}
          </h1>
        </div>
        <div className="flex gap-2.5">
          <Link
            href="/checkout?mode=wallet_topup"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-brand"
          >
            <Wallet className="h-4 w-4 text-brand" />
            {locale === "vi" ? "Nạp Ví VietQR" : "Top Up Wallet"}
          </Link>
          <Link
            href="/exams"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover"
          >
            {locale === "vi" ? "Vào Kho đề thi" : "Open Exam Bank"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* KPI Row (Real Supabase Data) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>{locale === "vi" ? "Gói hiện tại" : "Active Plan"}</span>
            <Sparkles className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-ink">
            {data.planName}
          </p>
          <p className="mt-1 text-[11px] text-brand">
            {data.daysLeft > 0
              ? locale === "vi"
                ? `Còn ${data.daysLeft} ngày sử dụng`
                : `${data.daysLeft} days remaining`
              : locale === "vi"
              ? "Nâng cấp để mở khóa AI Grading"
              : "Upgrade to unlock AI Grading"}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Full Writing AI</span>
            <PenTool className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink">
            {data.writingRemaining} / {data.writingTotal}
          </p>
          <p className="mt-1 text-[11px] text-ink-subtle">
            {locale === "vi" ? "lượt chấm còn lại" : "gradings remaining"}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Full Speaking AI</span>
            <Mic className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink">
            {data.speakingRemaining} / {data.speakingTotal}
          </p>
          <p className="mt-1 text-[11px] text-ink-subtle">
            {locale === "vi" ? "lượt thi còn lại" : "exams remaining"}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Ví GREEN IELTS</span>
            <Wallet className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-brand">
            {formatVND(data.walletBalanceVnd)}
          </p>
          <p className="mt-1 text-[11px] text-ink-subtle">
            {locale === "vi"
              ? "Thanh toán 1 chạm hoặc nạp VietQR"
              : "Instant 1-click checkout"}
          </p>
        </div>
      </div>

      {/* Band Progression Chart + Quick Launch */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-border-subtle bg-surface p-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-brand" />
            <h2 className="font-display text-base font-bold text-ink">
              {locale === "vi"
                ? "Biểu đồ Tiến bộ Band điểm"
                : "Band Score Progression"}
            </h2>
          </div>

          {data.bandHistory.length === 0 ? (
            <div className="mt-6 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle bg-canvas text-center p-6">
              <p className="text-sm font-medium text-ink">
                {locale === "vi"
                  ? "Chưa có bài thi thử nào được chấm điểm"
                  : "No graded mock attempts yet"}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {locale === "vi"
                  ? "Hoàn thành bài Reading hoặc Listening đầu tiên để biểu đồ tự động cập nhật."
                  : "Complete your first Reading or Listening test to start tracking your band."}
              </p>
            </div>
          ) : (
            <div className="mt-6 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.bandHistory}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border-subtle)"
                  />
                  <XAxis
                    dataKey="test"
                    stroke="var(--text-subtle)"
                    fontSize={12}
                  />
                  <YAxis
                    domain={[0, 9]}
                    stroke="var(--text-subtle)"
                    fontSize={12}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      borderRadius: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="band"
                    stroke="#047857"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#047857" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-border-subtle bg-surface p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              {locale === "vi" ? "Luyện nhanh hôm nay" : "Quick Practice"}
            </h2>
            <div className="mt-4 space-y-2.5">
              {[
                {
                  label: "Reading — Academic Mock 01",
                  href: "/exam/academic-mock-01/reading?mode=practice",
                },
                {
                  label: "Listening — Academic Mock 01",
                  href: "/exam/academic-mock-01/listening?mode=practice",
                },
                {
                  label: "Writing — Task 1 & 2 AI Grade",
                  href: "/exam/academic-mock-01/writing?mode=practice",
                },
                {
                  label: "Speaking — Lip-Sync Examiner Room",
                  href: "/exam/academic-mock-01/speaking",
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas px-4 py-3 text-xs font-medium text-ink hover:border-brand transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-brand" />
                    {item.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-ink-subtle" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
