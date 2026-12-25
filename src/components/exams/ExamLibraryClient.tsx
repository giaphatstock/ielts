"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Headphones,
  PenTool,
  Mic,
  ShieldCheck,
  Sparkles,
  Search,
  ArrowRight,
  Layers,
} from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";
import type { ExamSkill } from "@/types/database";

export interface ExamLibraryItem {
  slug: string;
  title: string;
  exam_type: "academic" | "general_training";
  category: "full_mock" | "practice_set" | "forecast_2026";
  difficulty: "easy" | "medium" | "hard";
  is_free_preview: boolean;
  skills_available: ExamSkill[];
  description_vi?: string;
  description_en?: string;
  commit_sha: string;
}

const SKILL_META: Record<
  ExamSkill,
  { label: string; icon: typeof BookOpen; duration: string }
> = {
  listening: { label: "Listening", icon: Headphones, duration: "30m + 2m" },
  reading: { label: "Reading", icon: BookOpen, duration: "60m" },
  writing: { label: "Writing", icon: PenTool, duration: "60m" },
  speaking: { label: "Speaking", icon: Mic, duration: "14m" },
};

export function ExamLibraryClient({ exams }: { exams: ExamLibraryItem[] }) {
  const { locale } = useLanguage();
  const [mode, setMode] = useState<"practice" | "full_test">("practice");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filtered = exams.filter((exam) => {
    if (categoryFilter !== "all" && exam.category !== categoryFilter) {
      return false;
    }
    if (
      query.trim() &&
      !exam.title.toLowerCase().includes(query.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-border-subtle pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            {locale === "vi"
              ? "Kho đề chuẩn GitHub · Đồng bộ thời gian thực"
              : "GitHub-Synced Exam Bank · Version Synchronized"}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {locale === "vi"
              ? "Thư viện Đề thi IELTS Trên Máy Tính"
              : "Computer-Delivered IELTS Exam Library"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            {locale === "vi"
              ? "Chọn chế độ Luyện tập tự chọn từng kỹ năng hoặc Thi thử Full Test chuẩn phòng thi (toàn màn hình & chống gian lận 3-Strike)."
              : "Choose flexible single-skill Practice Mode or strict exam-hall Full Test Mode with 3-Strike fullscreen proctoring."}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setMode("practice")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
              mode === "practice"
                ? "bg-canvas text-ink shadow-xs ring-1 ring-border-subtle"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <Layers className="h-3.5 w-3.5 text-brand" />
            {locale === "vi" ? "Luyện tập (Practice)" : "Practice Mode"}
          </button>
          <button
            type="button"
            onClick={() => setMode("full_test")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
              mode === "full_test"
                ? "bg-brand text-on-brand shadow-xs"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {locale === "vi"
              ? "Thi thử (Full Test · 3-Strike)"
              : "Full Test (3-Strike)"}
          </button>
        </div>
      </div>

      {/* Mode Info Banner */}
      <div
        className={cn(
          "mt-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
          mode === "full_test"
            ? "border-brand/40 bg-brand-soft text-ink"
            : "border-border-subtle bg-surface text-ink-muted"
        )}
      >
        <div className="flex items-center gap-2.5">
          {mode === "full_test" ? (
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0 text-brand" />
          )}
          <span>
            {mode === "full_test"
              ? locale === "vi"
                ? "Chế độ Thi thử chuẩn phòng thi: Bắt buộc Toàn màn hình, chặn copy-paste từ ngoài, Listening chỉ phát 1 lần + 2 phút kiểm tra, tự động nộp bài sau 3 lần rời màn hình."
                : "Full Test Mode: Fullscreen enforced, external paste blocked, Listening plays once with 2-min review, auto-submits on 3rd strike."
              : locale === "vi"
              ? "Chế độ Luyện tập: Chọn tự do từng kỹ năng/Passage, chấm điểm tức thì với giải thích & dẫn chứng, nghe lại audio thoải mái."
              : "Practice Mode: Practice any skill freely, instant objective grading with passage evidence & replayable audio."}
          </span>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", vi: "Tất cả", en: "All" },
            { id: "full_mock", vi: "Full Mock", en: "Full Mock" },
            { id: "forecast_2026", vi: "Forecast 2026", en: "Forecast 2026" },
            { id: "practice_set", vi: "Luyện tập", en: "Practice Set" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                categoryFilter === cat.id
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
              )}
            >
              {cat[locale]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={locale === "vi" ? "Tìm tên đề thi..." : "Search exams..."}
            className="h-9 w-full rounded-xl border border-border-subtle bg-surface pl-9 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {/* Exam Cards */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {filtered.map((exam) => (
          <div
            key={exam.slug}
            className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-6 transition-colors hover:border-border-strong"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-brand">
                    {exam.exam_type}
                  </span>
                  <span className="rounded-md border border-border-subtle bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                    {exam.category.replace("_", " ")}
                  </span>
                  {exam.is_free_preview && (
                    <span className="rounded-md border border-brand/30 bg-canvas px-2 py-0.5 text-[11px] font-semibold text-brand">
                      Free Preview
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-ink-subtle">
                  #{exam.commit_sha.slice(0, 8)}
                </span>
              </div>

              <h2 className="mt-4 font-display text-lg font-bold text-ink">
                {exam.title}
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                {locale === "vi"
                  ? exam.description_vi ?? exam.description_en
                  : exam.description_en ?? exam.description_vi}
              </p>
            </div>

            {/* Skill Launch Buttons */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {exam.skills_available.map((skill) => {
                const meta = SKILL_META[skill];
                const Icon = meta.icon;
                const href =
                  skill === "speaking"
                    ? `/exam/${exam.slug}/speaking?mode=${mode}`
                    : `/exam/${exam.slug}/${skill}?mode=${mode}`;

                return (
                  <Link
                    key={skill}
                    href={href}
                    className="group flex flex-col justify-between rounded-xl border border-border-subtle bg-canvas p-3 hover:border-brand transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="h-4 w-4 text-brand" />
                      <ArrowRight className="h-3.5 w-3.5 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                    </div>
                    <div className="mt-2.5">
                      <p className="text-xs font-semibold text-ink">
                        {meta.label}
                      </p>
                      <p className="font-mono text-[10px] text-ink-subtle">
                        {meta.duration}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
