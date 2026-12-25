"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";
import type { AppTheme } from "@/components/providers/ThemeProvider";

interface ThemeSwitcherProps {
  compact?: boolean;
  className?: string;
}

const THEME_OPTIONS: { id: AppTheme; icon: typeof Sun }[] = [
  { id: "light", icon: Sun },
  { id: "eye-care", icon: Eye },
  { id: "dark", icon: Moon },
];

export function ThemeSwitcher({ compact = false, className }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const activeTheme = (mounted ? theme : "light") as AppTheme;

  return (
    <div
      role="radiogroup"
      aria-label={t.nav.theme}
      className={cn(
        "inline-flex items-center rounded-full border border-border-subtle bg-surface p-0.5",
        className
      )}
    >
      {THEME_OPTIONS.map(({ id, icon: Icon }) => {
        const isActive = activeTheme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isActive}
            title={t.themes[id]}
            onClick={() => setTheme(id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              isActive
                ? "bg-canvas text-ink shadow-xs ring-1 ring-border-subtle"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span className="hidden sm:inline">{t.themes[id]}</span>}
          </button>
        );
      })}
    </div>
  );
}
