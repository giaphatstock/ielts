"use client";

import React from "react";
import {
  Eye,
  LayoutGrid,
  Sparkles,
  ShieldAlert,
  Users,
  QrCode,
} from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";

const FEATURE_ICONS = [Eye, LayoutGrid, Sparkles, ShieldAlert, Users, QrCode];

export function FeaturesSection() {
  const { t } = useLanguage();

  return (
    <section id="features" className="border-b border-border-subtle py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand">
            {t.features.eyebrow}
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t.features.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">
            {t.features.subtitle}
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {t.features.items.map((item, idx) => {
            const Icon = FEATURE_ICONS[idx] ?? Sparkles;
            return (
              <div
                key={item.title}
                className="group rounded-2xl border border-border-subtle bg-surface p-6 transition-colors hover:border-border-strong"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-canvas text-brand">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-base font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
