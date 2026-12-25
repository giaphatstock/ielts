"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Wallet,
  Building2,
  BookOpen,
} from "lucide-react";
import {
  COMMERCIAL_PLANS,
  CLASSROOM_MIN_SEATS,
  calculatePlanTotalVnd,
  type SingleSkillOption,
} from "@/lib/pricing";
import { formatVND, cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCartStore } from "@/store/cart";

export function PricingSection() {
  const { locale, t } = useLanguage();
  const addPlan = useCartStore((s) => s.addPlan);

  const [selectedSkill, setSelectedSkill] = useState<SingleSkillOption>("reading");
  const [classroomSeats, setClassroomSeats] = useState<number>(CLASSROOM_MIN_SEATS);
  const [seatError, setSeatError] = useState<boolean>(false);

  const handleSeatChange = (value: number) => {
    if (Number.isNaN(value)) return;
    if (value < CLASSROOM_MIN_SEATS) {
      setClassroomSeats(CLASSROOM_MIN_SEATS);
      setSeatError(true);
      return;
    }
    setSeatError(false);
    setClassroomSeats(Math.min(1000, Math.floor(value)));
  };

  const singleSkillPlan = COMMERCIAL_PLANS.find((p) => p.id === "single_skill")!;
  const individualPlan = COMMERCIAL_PLANS.find((p) => p.id === "individual")!;
  const classroomPlan = COMMERCIAL_PLANS.find((p) => p.id === "classroom")!;

  const orderedPlans = [singleSkillPlan, individualPlan, classroomPlan];

  return (
    <section id="pricing" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            {t.pricing.eyebrow}
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t.pricing.title}
          </h2>
          <p className="mt-4 text-base text-ink-muted">{t.pricing.subtitle}</p>
        </div>

        {/* 3 Commercial Tiers Grid */}
        <div className="mt-14 grid grid-cols-1 gap-7 lg:grid-cols-3 lg:items-stretch">
          {orderedPlans.map((plan) => {
            const isPopular = plan.id === "individual";
            const isClassroom = plan.id === "classroom";
            const isSingle = plan.id === "single_skill";

            const dynamicTotal = isClassroom
              ? calculatePlanTotalVnd("classroom", classroomSeats)
              : plan.unitPriceVnd;

            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border p-7 transition-shadow",
                  isPopular
                    ? "border-brand bg-canvas shadow-lg ring-1 ring-brand/20"
                    : "border-border-subtle bg-surface"
                )}
              >
                {plan.badge && (
                  <div className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                    {isPopular ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : (
                      <Building2 className="h-3.5 w-3.5" />
                    )}
                    {plan.badge[locale]}
                  </div>
                )}

                <div>
                  <h3 className="font-display text-xl font-bold text-ink">
                    {plan.name[locale]}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {plan.tagline[locale]}
                  </p>

                  {/* Price Block */}
                  <div className="mt-6 border-y border-border-subtle py-5">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold tracking-tight text-ink">
                        {formatVND(plan.unitPriceVnd)}
                      </span>
                      <span className="text-xs font-medium text-ink-muted">
                        {plan.billingUnit[locale]}
                      </span>
                    </div>

                    {!isClassroom && (
                      <p className="mt-1 font-mono text-xs text-ink-subtle">
                        {t.pricing.perMonthNote} {formatVND(plan.unitPriceVnd)}
                      </p>
                    )}

                    {/* Quota Pills */}
                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      <span className="rounded-md border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink">
                        {plan.allFourSkills
                          ? t.pricing.all4Skills
                          : t.pricing.singleSkillOnly}
                      </span>
                      {plan.writingQuota > 0 ? (
                        <>
                          <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-brand">
                            {plan.writingQuota} {t.pricing.quotaWriting}
                          </span>
                          <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-brand">
                            {plan.speakingQuota} {t.pricing.quotaSpeaking}
                          </span>
                        </>
                      ) : (
                        <span className="rounded-md border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] text-ink-subtle">
                          {t.pricing.noAiQuota}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Single Skill Selector */}
                  {isSingle && (
                    <div className="mt-5 rounded-xl border border-border-subtle bg-canvas p-3.5">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-ink">
                        <BookOpen className="h-3.5 w-3.5 text-brand" />
                        {t.pricing.selectSkillLabel}
                      </label>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        {(["reading", "listening"] as const).map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => setSelectedSkill(skill)}
                            className={cn(
                              "rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                              selectedSkill === skill
                                ? "border-brand bg-brand-soft text-brand font-semibold"
                                : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
                            )}
                          >
                            {skill === "reading"
                              ? t.pricing.reading
                              : t.pricing.listening}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Classroom Interactive Seat Calculator (>= 20) */}
                  {isClassroom && (
                    <div className="mt-5 rounded-xl border border-border-subtle bg-canvas p-3.5">
                      <label
                        htmlFor="classroom-seats-input"
                        className="block text-xs font-medium text-ink"
                      >
                        {t.pricing.classroomSeatsLabel}
                      </label>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSeatChange(classroomSeats - 1)}
                          disabled={classroomSeats <= CLASSROOM_MIN_SEATS}
                          aria-label="Decrease seats"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink hover:border-border-strong disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          id="classroom-seats-input"
                          type="number"
                          min={CLASSROOM_MIN_SEATS}
                          max={1000}
                          value={classroomSeats}
                          onChange={(e) => handleSeatChange(Number(e.target.value))}
                          className="h-9 w-full rounded-lg border border-border-subtle bg-surface px-3 text-center font-mono text-sm font-semibold text-ink focus:border-brand focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSeatChange(classroomSeats + 5)}
                          aria-label="Increase seats by 5"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink hover:border-border-strong cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {seatError && (
                        <p className="mt-1.5 text-[11px] text-danger">
                          {t.pricing.classroomMinError}
                        </p>
                      )}

                      <div className="mt-3 flex items-baseline justify-between border-t border-border-subtle pt-2.5">
                        <span className="text-xs text-ink-muted">
                          {t.pricing.classroomTotalLabel}
                        </span>
                        <span className="font-mono text-base font-bold text-brand">
                          {formatVND(dynamicTotal)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Features List */}
                  <ul className="mt-6 space-y-3">
                    {plan.features[locale].map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-sm text-ink-muted"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA Button */}
                <button
                  type="button"
                  onClick={() =>
                    addPlan({
                      planId: plan.id,
                      selectedSkill: isSingle ? selectedSkill : undefined,
                      seatCount: isClassroom ? classroomSeats : 1,
                    })
                  }
                  className={cn(
                    "mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer",
                    isPopular
                      ? "bg-brand text-on-brand hover:bg-brand-hover"
                      : "border border-border-strong bg-canvas text-ink hover:border-brand hover:text-brand"
                  )}
                >
                  <ShoppingBag className="h-4 w-4" />
                  {t.pricing.ctaAddCart}
                </button>
              </div>
            );
          })}
        </div>

        {/* Wallet Top-Up Banner */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-6 sm:flex-row sm:items-center sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-ink">
                {t.pricing.walletBannerTitle}
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                {t.pricing.walletBannerDesc}
              </p>
            </div>
          </div>

          <Link
            href="/checkout?mode=wallet_topup"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-canvas px-5 text-sm font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
          >
            {t.pricing.walletCta}
          </Link>
        </div>
      </div>
    </section>
  );
}
