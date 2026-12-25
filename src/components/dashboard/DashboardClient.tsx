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

const BAND_PROGRESS = [
  { test: "Mock 01", band: 6.0 },
  { test: "Mock 02", band: 6.5 },
  { test: "Mock 03", band: 6.5 },
  { test: "Mock 04", band: 7.0 },
  { test: "Mock 05", band: 7.5 },
];

export function DashboardClient() {
  const { locale } = useLanguage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            STUDENT WORKSPACE
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-ink">
            {locale === "vi" ? "Tổng quan Học tập & Hạn mức AI" : "Learning Dashboard & AI Quotas"}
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Gói hiện tại</span>
            <Sparkles className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-ink">Individual</p>
          <p className="mt-1 text-[11px] text-brand">Đủ 4 kỹ năng · Còn 24 ngày</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Full Writing AI</span>
            <PenTool className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink">12 / 16</p>
          <p className="mt-1 text-[11px] text-ink-subtle">lượt chấm còn lại</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Full Speaking AI</span>
            <Mic className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink">9 / 12</p>
          <p className="mt-1 text-[11px] text-ink-subtle">lượt thi còn lại</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Ví GREEN IELTS</span>
            <Wallet className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-brand">
            {formatVND(350_000)}
          </p>
          <p className="mt-1 text-[11px] text-ink-subtle">Sẵn sàng thanh toán 1 chạm</p>
        </div>
      </div>

      {/* Band Progression Chart + Quick Launch */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-border-subtle bg-surface p-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-brand" />
            <h2 className="font-display text-base font-bold text-ink">
              {locale === "vi" ? "Biểu đồ Tiến bộ Band điểm" : "Band Score Progression"}
            </h2>
          </div>
          <div className="mt-6 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={BAND_PROGRESS}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="test" stroke="var(--text-subtle)" fontSize={12} />
                <YAxis domain={[4, 9]} stroke="var(--text-subtle)" fontSize={12} />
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
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-border-subtle bg-surface p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              {locale === "vi" ? "Luyện nhanh hôm nay" : "Quick Practice"}
            </h2>
            <div className="mt-4 space-y-2.5">
              {[
                { label: "Reading — Academic Mock 01", href: "/exam/academic-mock-01/reading?mode=practice" },
                { label: "Listening — Academic Mock 01", href: "/exam/academic-mock-01/listening?mode=practice" },
                { label: "Writing — Task 1 & 2 AI Grade", href: "/exam/academic-mock-01/writing?mode=practice" },
                { label: "Speaking — Lip-Sync Examiner Room", href: "/exam/academic-mock-01/speaking" },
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
