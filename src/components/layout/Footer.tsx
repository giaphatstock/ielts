"use client";

import React from "react";
import Link from "next/link";
import { Leaf } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-border-subtle bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-on-brand">
                <Leaf className="h-4 w-4" strokeWidth={2.2} />
              </div>
              <span className="font-display text-base font-bold tracking-tight text-ink">
                GREEN <span className="font-mono text-xs text-brand">IELTS</span>
              </span>
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-muted">
              {t.footer.desc}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              {t.footer.product}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link href="/exams" className="hover:text-ink transition-colors">
                  {t.nav.exams}
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="hover:text-ink transition-colors">
                  {t.nav.pricing}
                </Link>
              </li>
              <li>
                <Link href="/classroom" className="hover:text-ink transition-colors">
                  {t.nav.classroom}
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-ink transition-colors">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              {t.footer.company}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link href="/login" className="hover:text-ink transition-colors">
                  {t.nav.login}
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-ink transition-colors">
                  {t.nav.signup}
                </Link>
              </li>
              <li>
                <span className="text-ink-subtle">support@greenielts.vn</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border-subtle pt-6 sm:flex-row">
          <p className="text-xs text-ink-subtle">
            © {new Date().getFullYear()} GREEN IELTS Education. {t.footer.rights}
          </p>
          <p className="font-mono text-[11px] text-ink-subtle">
            WCAG 2.2 AA/AAA · Light · Obsidian Dark · Warm Eye Care
          </p>
        </div>
      </div>
    </footer>
  );
}
