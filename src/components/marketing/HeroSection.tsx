"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  BookOpen,
  Headphones,
  PenTool,
  Mic,
  Flag,
} from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { cn } from "@/lib/utils";

type PreviewTab = "reading" | "listening" | "writing" | "speaking";

export function HeroSection() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<PreviewTab>("reading");
  const [selectedAnswer, setSelectedAnswer] = useState<string>("TRUE");

  const tabs: { id: PreviewTab; label: string; icon: typeof BookOpen }[] = [
    { id: "reading", label: t.preview.readingTab, icon: BookOpen },
    { id: "listening", label: t.preview.listeningTab, icon: Headphones },
    { id: "writing", label: t.preview.writingTab, icon: PenTool },
    { id: "speaking", label: t.preview.speakingTab, icon: Mic },
  ];

  return (
    <section className="relative overflow-hidden border-b border-border-subtle">
      {/* Subtle top emerald radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 h-80 bg-[radial-gradient(ellipse_at_top,var(--accent-primary-soft),transparent_70%)] opacity-80"
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            <span>{t.hero.eyebrow}</span>
          </div>

          <h1 className="mt-7 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl lg:leading-[1.08]">
            {t.hero.titleLine1}
            <br />
            <span className="text-brand">{t.hero.titleLine2}</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {t.hero.subtitle}
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/exams"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-on-brand shadow-xs hover:bg-brand-hover transition-colors sm:w-auto"
            >
              {t.hero.ctaPrimary}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/#pricing"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-border-subtle bg-canvas px-6 text-sm font-semibold text-ink hover:border-border-strong hover:bg-surface transition-colors sm:w-auto"
            >
              {t.hero.ctaPricing}
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
              {t.hero.trust1}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
              {t.hero.trust2}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
              {t.hero.trust3}
            </span>
          </div>
        </div>

        {/* Interactive Exam Workspace Showcase */}
        <div className="mt-16 rounded-2xl border border-border-subtle bg-surface p-2 sm:p-3 shadow-sm">
          <div className="overflow-hidden rounded-xl border border-border-subtle bg-canvas">
            {/* Top Exam Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface px-4 py-2.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                  <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                  <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                </div>
                <span className="ml-2 font-mono text-xs text-ink-muted">
                  GREEN IELTS · Computer-Delivered Mock
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-canvas px-2.5 py-1 font-mono text-xs font-semibold text-ink">
                  <Clock className="h-3.5 w-3.5 text-brand" />
                  <span>54:18</span>
                </div>
                <ThemeSwitcher compact />
              </div>
            </div>

            {/* Skill Tabs */}
            <div className="flex overflow-x-auto border-b border-border-subtle bg-canvas px-3">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    "inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-xs font-medium transition-colors cursor-pointer",
                    activeTab === id
                      ? "border-brand text-brand"
                      : "border-transparent text-ink-muted hover:text-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* Interactive Split-Screen Mock */}
            <div className="grid grid-cols-1 divide-y divide-border-subtle lg:grid-cols-2 lg:divide-x lg:divide-y-0">
              {/* Left Pane: Passage / Prompt */}
              <div className="p-6 sm:p-8 text-left">
                <span className="font-mono text-[11px] uppercase tracking-wider text-brand">
                  {activeTab === "reading" && "Academic Reading · Passage 2"}
                  {activeTab === "listening" && "Listening · Part 3 Audio Preflight"}
                  {activeTab === "writing" && "Academic Writing · Task 2"}
                  {activeTab === "speaking" && "Speaking · Part 2 Cue Card"}
                </span>

                <h3 className="mt-2 font-serif text-xl font-semibold text-ink">
                  {t.preview.passageTitle}
                </h3>

                <p className="mt-4 font-serif text-[15px] leading-relaxed text-ink-muted">
                  {t.preview.passageExcerpt1}
                  <mark className="hl-yellow text-ink font-medium">
                    {t.preview.passageHighlight}
                  </mark>
                  {t.preview.passageExcerpt2}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-1">
                    <span className="h-2.5 w-2.5 rounded-full hl-yellow border border-border-strong" />
                    Token-Indexed Highlight
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-1">
                    <span className="h-2.5 w-2.5 rounded-full hl-mint border border-border-strong" />
                    WCAG 2.2 AA/AAA
                  </span>
                </div>
              </div>

              {/* Right Pane: Interactive Question */}
              <div className="flex flex-col justify-between bg-surface/40 p-6 sm:p-8 text-left">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-ink-muted">
                      {t.preview.qLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-canvas px-2.5 py-0.5 text-[11px] text-ink-muted">
                      <Flag className="h-3 w-3 text-warning" />
                      {t.preview.flagged}
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-medium leading-relaxed text-ink">
                    {t.preview.qText}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {["TRUE", "FALSE", "NOT GIVEN"].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedAnswer(opt)}
                        className={cn(
                          "rounded-lg border px-3 py-2.5 font-mono text-xs font-semibold transition-colors cursor-pointer",
                          selectedAnswer === opt
                            ? "border-brand bg-brand text-on-brand"
                            : "border-border-subtle bg-canvas text-ink hover:border-border-strong"
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bottom Question Pill Bar Preview */}
                <div className="mt-6 flex items-center justify-between border-t border-border-subtle pt-4">
                  <div className="flex items-center gap-1.5">
                    {[12, 13, 14, 15, 16, 17].map((q) => (
                      <span
                        key={q}
                        className={cn(
                          "flex h-7 w-7 items-center justify-center font-mono text-xs font-medium",
                          q === 14
                            ? "rounded-full border-2 border-brand bg-brand-soft text-brand font-bold"
                            : q < 14
                            ? "rounded-md bg-brand text-on-brand"
                            : "rounded-md border border-border-subtle bg-canvas text-ink-muted"
                        )}
                      >
                        {q}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-xs text-brand font-medium">
                    13/40 {t.preview.answered}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
