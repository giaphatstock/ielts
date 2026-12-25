"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  QrCode,
  Wallet,
  Building2,
  Loader2,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { useCartStore } from "@/store/cart";
import { COMMERCIAL_PLANS } from "@/lib/pricing";
import { formatVND, cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  SePayCheckoutModal,
  type SePayOrderInfo,
} from "@/components/checkout/SePayCheckoutModal";

const TOPUP_PRESETS = [200_000, 500_000, 1_000_000, 2_000_000, 6_000_000];

export function CheckoutClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const { items, getTotalVnd, clearCart } = useCartStore();

  const initialMode =
    searchParams.get("mode") === "wallet_topup" ? "wallet_topup" : "plan_checkout";
  const initialMethod =
    searchParams.get("method") === "wallet" ? "wallet" : "sepay";

  const [orderType, setOrderType] = useState<"plan_checkout" | "wallet_topup">(
    initialMode
  );
  const [paymentMethod, setPaymentMethod] = useState<"sepay" | "wallet">(
    initialMethod
  );
  const [topupAmount, setTopupAmount] = useState<number>(500_000);
  const [orgName, setOrgName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [walletPaidSuccess, setWalletPaidSuccess] = useState(false);
  const [activeOrder, setActiveOrder] = useState<SePayOrderInfo | null>(null);

  const hasClassroom = items.some((i) => i.planId === "classroom");
  const cartTotal = getTotalVnd();

  const handleCheckout = async () => {
    setErrorMsg(null);
    setLoading(true);

    try {
      const payload =
        orderType === "wallet_topup"
          ? {
              order_type: "wallet_topup",
              payment_method: "sepay",
              topup_amount_vnd: topupAmount,
            }
          : {
              order_type: "plan_checkout",
              payment_method: paymentMethod,
              items: items.map((item) => ({
                planId: item.planId,
                selectedSkill: item.selectedSkill,
                seatCount: item.seatCount,
                orgName:
                  item.planId === "classroom" && orgName.trim()
                    ? orgName.trim()
                    : undefined,
              })),
            };

      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error ?? "Không thể khởi tạo đơn hàng.");
        return;
      }

      if (data.paid_via_wallet) {
        setWalletPaidSuccess(true);
        clearCart();
        setTimeout(() => {
          router.push(hasClassroom ? "/classroom" : "/exams");
        }, 1800);
        return;
      }

      setActiveOrder({
        ...(data as SePayOrderInfo),
        hasClassroom,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Checkout error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link
        href="/#pricing"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {locale === "vi" ? "Quay lại Bảng giá" : "Back to Pricing"}
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
          {orderType === "wallet_topup"
            ? locale === "vi"
              ? "Nạp Ví GREEN IELTS"
              : "Top Up GREEN IELTS Wallet"
            : locale === "vi"
            ? "Thanh toán Đơn hàng"
            : "Complete Your Order"}
        </h1>

        <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setOrderType("plan_checkout")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
              orderType === "plan_checkout"
                ? "bg-canvas text-ink shadow-xs ring-1 ring-border-subtle"
                : "text-ink-muted"
            )}
          >
            {locale === "vi" ? "Thanh toán gói" : "Plan Checkout"}
          </button>
          <button
            type="button"
            onClick={() => setOrderType("wallet_topup")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
              orderType === "wallet_topup"
                ? "bg-canvas text-ink shadow-xs ring-1 ring-border-subtle"
                : "text-ink-muted"
            )}
          >
            {locale === "vi" ? "Nạp Ví VietQR" : "Wallet Top-Up"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {walletPaidSuccess && (
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-brand/40 bg-brand-soft p-5 text-sm font-medium text-brand">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>
            {locale === "vi"
              ? "Thanh toán bằng Ví thành công! Đang chuyển hướng..."
              : "Wallet payment succeeded! Redirecting..."}
          </span>
        </div>
      )}

      {orderType === "wallet_topup" ? (
        <div className="mt-8 rounded-2xl border border-border-subtle bg-surface p-7 space-y-6">
          <div>
            <label className="text-xs font-semibold text-ink">
              {locale === "vi"
                ? "Chọn nhanh mức nạp (VND)"
                : "Select quick deposit amount (VND)"}
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {TOPUP_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTopupAmount(amt)}
                  className={cn(
                    "rounded-xl border py-2.5 font-mono text-xs font-bold transition-colors cursor-pointer",
                    topupAmount === amt
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border-subtle bg-canvas text-ink hover:border-border-strong"
                  )}
                >
                  {formatVND(amt)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-ink-muted">
              {locale === "vi"
                ? "Hoặc nhập số tiền tùy chọn (tối thiểu 50.000 ₫)"
                : "Or enter custom amount (min 50,000 ₫)"}
            </label>
            <input
              type="number"
              min={50_000}
              step={10_000}
              value={topupAmount}
              onChange={(e) => setTopupAmount(Number(e.target.value))}
              className="mt-2 h-11 w-full rounded-xl border border-border-subtle bg-canvas px-4 font-mono text-base font-bold text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleCheckout()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <QrCode className="h-4 w-4" />
            )}
            {locale === "vi"
              ? `Tạo mã VietQR nạp ${formatVND(topupAmount)}`
              : `Generate VietQR for ${formatVND(topupAmount)}`}
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-border-subtle bg-surface p-6">
              <h2 className="font-display text-sm font-bold text-ink">
                {locale === "vi" ? "Chi tiết gói đã chọn" : "Selected Plans"}
              </h2>
              {items.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">
                  {locale === "vi"
                    ? "Giỏ hàng trống. Hãy quay lại Bảng giá để chọn gói."
                    : "Your cart is empty. Return to Pricing to add a plan."}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {items.map((item) => {
                    const plan = COMMERCIAL_PLANS.find(
                      (p) => p.id === item.planId
                    );
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas p-4"
                      >
                        <div>
                          <p className="font-display text-sm font-semibold text-ink">
                            {plan?.name[locale]}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {item.planId === "classroom"
                              ? `${item.seatCount} students × 300.000 ₫`
                              : item.planId === "single_skill"
                              ? `Skill: ${item.selectedSkill}`
                              : "All 4 skills · 16W / 12S"}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-ink">
                          {formatVND(item.totalVnd)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {hasClassroom && (
                <div className="mt-5 border-t border-border-subtle pt-4">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Building2 className="h-3.5 w-3.5 text-brand" />
                    {locale === "vi"
                      ? "Tên Trung tâm / Lớp học (Classroom Organization)"
                      : "Center / Classroom Organization Name"}
                  </label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="VD: IELTS Fighter Class 7.5A"
                    className="mt-2 h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-5">
              <div className="flex items-baseline justify-between border-b border-border-subtle pb-4">
                <span className="text-sm text-ink-muted">
                  {locale === "vi" ? "Tổng thanh toán" : "Total"}
                </span>
                <span className="font-mono text-2xl font-bold text-brand">
                  {formatVND(cartTotal)}
                </span>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("sepay")}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-xs transition-colors cursor-pointer",
                    paymentMethod === "sepay"
                      ? "border-brand bg-brand-soft/60 text-ink font-semibold"
                      : "border-border-subtle bg-canvas text-ink-muted"
                  )}
                >
                  <QrCode className="h-4 w-4 text-brand" />
                  <span>SePay VietQR (Xác nhận tự động 3s)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("wallet")}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-xs transition-colors cursor-pointer",
                    paymentMethod === "wallet"
                      ? "border-brand bg-brand-soft/60 text-ink font-semibold"
                      : "border-border-subtle bg-canvas text-ink-muted"
                  )}
                >
                  <Wallet className="h-4 w-4 text-brand" />
                  <span>Ví GREEN IELTS (Trừ số dư tức thì)</span>
                </button>
              </div>

              <button
                type="button"
                disabled={loading || items.length === 0}
                onClick={() => void handleCheckout()}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {paymentMethod === "sepay"
                  ? locale === "vi"
                    ? "Tạo mã VietQR thanh toán"
                    : "Generate VietQR Code"
                  : locale === "vi"
                  ? "Xác nhận thanh toán bằng Ví"
                  : "Confirm Wallet Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeOrder && (
        <SePayCheckoutModal
          order={activeOrder}
          onClose={() => setActiveOrder(null)}
          onPaidSuccess={() => clearCart()}
        />
      )}
    </div>
  );
}
