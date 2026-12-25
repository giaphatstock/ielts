"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Menu, X, Leaf } from "lucide-react";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCartStore } from "@/store/cart";

export function Navbar() {
  const { t } = useLanguage();
  const { items, openCart } = useCartStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/exams", label: t.nav.exams },
    { href: "/#features", label: t.nav.practice },
    { href: "/#pricing", label: t.nav.pricing },
    { href: "/classroom", label: t.nav.classroom },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle glass-header">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-on-brand shadow-xs transition-transform group-hover:scale-[1.03]">
            <Leaf className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-ink">
              GREEN
            </span>
            <span className="font-mono text-xs font-semibold tracking-widest text-brand">
              IELTS
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-ink-muted hover:text-ink transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-2.5">
          <LanguageSwitcher />
          <ThemeSwitcher compact />

          <button
            type="button"
            onClick={openCart}
            aria-label={t.nav.cart}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-muted hover:border-border-strong hover:text-ink transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            {items.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-on-brand">
                {items.length}
              </span>
            )}
          </button>

          <div className="h-5 w-px bg-border-subtle mx-1" />

          <Link
            href="/login"
            className="text-sm font-medium text-ink-muted hover:text-ink transition-colors px-2 py-1.5"
          >
            {t.nav.login}
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-9 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-on-brand hover:bg-brand-hover transition-colors"
          >
            {t.nav.signup}
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={openCart}
            aria-label={t.nav.cart}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-muted"
          >
            <ShoppingBag className="h-4 w-4" />
            {items.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-semibold text-on-brand">
                {items.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-border-subtle bg-canvas px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface"
              >
                {link.label}
              </Link>
            ))}
            <div className="py-2">
              <ThemeSwitcher />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-subtle">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border-subtle text-sm font-medium text-ink"
              >
                {t.nav.login}
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-brand text-sm font-medium text-on-brand"
              >
                {t.nav.signup}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
