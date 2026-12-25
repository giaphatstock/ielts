"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Menu,
  X,
  Leaf,
  LogOut,
  LayoutDashboard,
  Shield,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCartStore } from "@/store/cart";
import { createClient } from "@/lib/supabase/client";

interface AuthUserSummary {
  email: string;
  fullName: string;
  role: string;
}

export function Navbar() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { items, openCart } = useCartStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      setAuthLoaded(true);
      return;
    }

    const supabase = createClient();

    const loadUser = async () => {
      try {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser) {
          setUser(null);
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", authUser.id)
          .maybeSingle();

        setUser({
          email: authUser.email ?? "",
          fullName:
            (profile?.full_name as string | null) ||
            (authUser.user_metadata?.full_name as string | undefined) ||
            (authUser.email?.split("@")[0] ?? "User"),
          role: (profile?.role as string | null) ?? "student",
        });
      } catch {
        setUser(null);
      } finally {
        setAuthLoaded(true);
      }
    };

    void loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        setAuthLoaded(true);
      } else {
        void loadUser();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUser(null);
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } catch {
      // Ignore
    }
  };

  const navLinks = [
    { href: "/exams", label: t.nav.exams },
    { href: "/#features", label: t.nav.practice },
    { href: "/#pricing", label: t.nav.pricing },
    { href: "/classroom", label: t.nav.classroom },
  ];

  const initials = (user?.fullName ?? "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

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

          {authLoaded && user ? (
            <div className="flex items-center gap-2">
              {user.role === "super_admin" && (
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-brand/40 bg-brand-soft px-3 text-xs font-semibold text-brand hover:bg-brand hover:text-on-brand transition-colors"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}

              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-full border border-border-subtle bg-surface pl-1.5 pr-3.5 text-xs font-semibold text-ink hover:border-brand transition-colors"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand font-mono text-[10px] font-bold text-on-brand">
                  {initials}
                </span>
                <span className="max-w-[120px] truncate">{user.fullName}</span>
              </Link>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={locale === "vi" ? "Đăng xuất" : "Sign out"}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-muted hover:border-danger/40 hover:text-danger transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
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
            </>
          )}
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

            {authLoaded && user ? (
              <div className="space-y-2 border-t border-border-subtle pt-3">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg bg-brand text-sm font-medium text-on-brand"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  {user.fullName}
                </Link>
                {user.role === "super_admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-10 items-center justify-center gap-2 rounded-lg border border-brand bg-brand-soft text-sm font-semibold text-brand"
                  >
                    <Shield className="h-4 w-4" />
                    Super-Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border-subtle text-sm font-medium text-danger"
                >
                  <LogOut className="h-4 w-4" />
                  {locale === "vi" ? "Đăng xuất" : "Sign out"}
                </button>
              </div>
            ) : (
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
            )}
          </div>
        </div>
      )}
    </header>
  );
}
