"use client";

import React, { useState, useRef, useEffect } from "react";
import { SlidersHorizontal, Sun, Moon, Eye, Type } from "lucide-react";
import { useTheme } from "next-themes";
import { useExamSessionStore, type ExamFontSize } from "@/store/exam-session";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";
import type { AppTheme } from "@/components/providers/ThemeProvider";

export function AccessibilityPopover() {
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { fontSize, setFontSize } = useExamSessionStore();
  const { locale, t } = useLanguage();
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const themes: { id: AppTheme; icon: typeof Sun; label: string }[] = [
    { id: "light", icon: Sun, label: t.themes.light },
    { id: "eye-care", icon: Eye, label: t.themes["eye-care"] },
    { id: "dark", icon: Moon, label: t.themes.dark },
  ];

  const fontSizes: { size: ExamFontSize; label: string }[] = [
    { size: 16, label: locale === "vi" ? "Chuẩn (16px)" : "Standard (16px)" },
    { size: 18, label: locale === "vi" ? "Lớn (18px)" : "Large (18px)" },
    { size: 20, label: locale === "vi" ? "Rất lớn (20px)" : "Extra Large (20px)" },
  ];

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-canvas px-2.5 text-xs font-medium text-ink hover:border-border-strong cursor-pointer"
        aria-expanded={open}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-brand" />
        <span className="hidden sm:inline">
          {locale === "vi" ? "Hiển thị" : "Display"}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-border-subtle bg-canvas p-4 shadow-xl">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              {locale === "vi" ? "Chế độ màu (3-Theme)" : "Color Theme"}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {themes.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors cursor-pointer",
                    theme === id
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate max-w-full">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 border-t border-border-subtle pt-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              <Type className="h-3.5 w-3.5" />
              {locale === "vi" ? "Cỡ chữ bài đọc" : "Reading Font Size"}
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              {fontSizes.map(({ size, label }) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    fontSize === size
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
                  )}
                >
                  <span>{label}</span>
                  <span className="font-mono text-[11px]">Aa</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
