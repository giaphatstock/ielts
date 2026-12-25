"use client";

import React from "react";
import { Languages } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, toggleLocale, t } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={t.nav.language}
      title={locale === "vi" ? "Switch to English" : "Chuyển sang Tiếng Việt"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:border-border-strong hover:text-ink transition-colors cursor-pointer",
        className
      )}
    >
      <Languages className="h-3.5 w-3.5 text-brand" />
      <span className="font-mono uppercase tracking-wider">{locale}</span>
    </button>
  );
}
