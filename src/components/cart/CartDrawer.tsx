"use client";

import React from "react";
import Link from "next/link";
import { X, Trash2, ShoppingBag, QrCode, Wallet, ShieldCheck } from "lucide-react";
import { useCartStore } from "@/store/cart";
import { COMMERCIAL_PLANS } from "@/lib/pricing";
import { formatVND } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function CartDrawer() {
  const { items, isOpen, closeCart, removeItem, getTotalVnd } = useCartStore();
  const { locale, t } = useLanguage();

  if (!isOpen) return null;

  const totalVnd = getTotalVnd();

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity"
        onClick={closeCart}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.cart.title}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border-subtle bg-canvas shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-brand" />
            <h2 className="font-display text-base font-semibold text-ink">
              {t.cart.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-muted">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <p className="mt-4 font-medium text-ink">{t.cart.emptyTitle}</p>
              <p className="mt-1 max-w-xs text-sm text-ink-muted">
                {t.cart.emptyDesc}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const plan = COMMERCIAL_PLANS.find((p) => p.id === item.planId);
                if (!plan) return null;
                return (
                  <li
                    key={item.id}
                    className="rounded-xl border border-border-subtle bg-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-sm font-semibold text-ink">
                          {plan.name[locale]}
                        </p>
                        {item.planId === "single_skill" && item.selectedSkill && (
                          <p className="mt-1 text-xs text-ink-muted">
                            {t.cart.skill}:{" "}
                            <span className="font-medium capitalize text-ink">
                              {item.selectedSkill}
                            </span>
                          </p>
                        )}
                        {item.planId === "classroom" && (
                          <p className="mt-1 text-xs text-ink-muted">
                            {item.seatCount} {t.cart.seats} ×{" "}
                            <span className="font-mono">
                              {formatVND(plan.unitPriceVnd)}
                            </span>
                          </p>
                        )}
                        <p className="mt-1.5 text-xs text-ink-subtle">
                          {plan.allFourSkills
                            ? `${t.pricing.all4Skills} · ${plan.writingQuota}W / ${plan.speakingQuota}S`
                            : t.pricing.noAiQuota}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={t.cart.remove}
                        className="rounded-md p-1.5 text-ink-subtle hover:bg-canvas hover:text-danger transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
                      <span className="text-xs text-ink-subtle">30 ngày</span>
                      <span className="font-mono text-sm font-semibold text-ink">
                        {formatVND(item.totalVnd)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-border-subtle bg-surface px-6 py-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-ink-muted">
                {t.cart.subtotal}
              </span>
              <span className="font-mono text-xl font-bold text-ink">
                {formatVND(totalVnd)}
              </span>
            </div>

            <div className="space-y-2.5">
              <Link
                href="/checkout?method=sepay"
                onClick={closeCart}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover transition-colors"
              >
                <QrCode className="h-4 w-4" />
                {t.cart.paySePay}
              </Link>
              <Link
                href="/checkout?method=wallet"
                onClick={closeCart}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 text-sm font-medium text-ink hover:border-border-strong transition-colors"
              >
                <Wallet className="h-4 w-4 text-brand" />
                {t.cart.payWallet}
              </Link>
            </div>

            <div className="flex items-start gap-2 text-xs text-ink-subtle">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand mt-0.5" />
              <p>{t.cart.note}</p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
