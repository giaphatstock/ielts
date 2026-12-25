"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatVND } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";

export interface SePayOrderInfo {
  order_id: string;
  order_code: string;
  order_type: "plan_checkout" | "wallet_topup";
  total_amount_vnd: number;
  qr_url: string;
  bank_acc: string;
  bank_code: string;
  account_name: string;
  expires_at: string;
  demo_mode?: boolean;
  hasClassroom?: boolean;
}

interface SePayCheckoutModalProps {
  order: SePayOrderInfo;
  onClose: () => void;
  onPaidSuccess: () => void;
}

export function SePayCheckoutModal({
  order,
  onClose,
  onPaidSuccess,
}: SePayCheckoutModalProps) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [isPaid, setIsPaid] = useState(false);

  // 15-minute payment countdown timer
  useEffect(() => {
    if (isPaid) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [isPaid]);

  // Zero-Polling Instant Confirmation via Supabase Realtime postgres_changes
  useEffect(() => {
    if (order.demo_mode || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`order-status-${order.order_id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${order.order_id}`,
        },
        (payload) => {
          const nextStatus = (payload.new as { status?: string })?.status;
          if (nextStatus === "paid") {
            setIsPaid(true);
            onPaidSuccess();
            setTimeout(() => {
              router.push(order.hasClassroom ? "/classroom" : "/exams");
            }, 2200);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [order.demo_mode, order.hasClassroom, order.order_id, onPaidSuccess, router]);

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-border-subtle bg-canvas shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-subtle bg-surface px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-brand" />
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                {locale === "vi"
                  ? "Thanh toán VietQR Tự động (SePay)"
                  : "Automated VietQR Payment (SePay)"}
              </h2>
              <p className="font-mono text-[11px] text-ink-subtle">
                {order.order_code}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Paid Success State */}
        {isPaid ? (
          <div className="flex flex-col items-center justify-center px-8 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-bold text-ink">
              {locale === "vi"
                ? "Thanh toán thành công!"
                : "Payment Confirmed!"}
            </h3>
            <p className="mt-2 max-w-sm text-sm text-ink-muted">
              {locale === "vi"
                ? "Gói cước và hạn mức AI của bạn đã được kích hoạt tự động. Đang chuyển hướng..."
                : "Your plan and AI quotas have been activated instantly. Redirecting..."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
            {/* Left: Dynamic VietQR */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={order.qr_url}
                alt={`VietQR ${order.order_code}`}
                className="h-56 w-56 rounded-xl border border-border-subtle bg-white p-2 object-contain"
              />
              <div className="mt-4 flex items-center gap-2 rounded-full border border-border-subtle bg-canvas px-3 py-1 font-mono text-xs text-ink">
                <Clock className="h-3.5 w-3.5 text-brand" />
                <span>
                  {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                </span>
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-ink-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
                {locale === "vi"
                  ? "Đang lắng nghe giao dịch Realtime..."
                  : "Listening for instant bank confirmation..."}
              </p>
            </div>

            {/* Right: Copyable Bank Transfer Details */}
            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                {[
                  { label: "Ngân hàng / Bank", key: "bank", value: order.bank_code },
                  { label: "Số tài khoản / Account", key: "acc", value: order.bank_acc },
                  { label: "Chủ tài khoản / Holder", key: "name", value: order.account_name },
                  {
                    label: "Số tiền chính xác / Amount",
                    key: "amount",
                    value: formatVND(order.total_amount_vnd),
                    raw: String(order.total_amount_vnd),
                  },
                  {
                    label: "Nội dung chuyển khoản (Bắt buộc)",
                    key: "memo",
                    value: order.order_code,
                    highlight: true,
                  },
                ].map((row) => (
                  <div
                    key={row.key}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                      row.highlight
                        ? "border-brand bg-brand-soft/50"
                        : "border-border-subtle bg-surface"
                    }`}
                  >
                    <div>
                      <p className="text-[11px] text-ink-subtle">{row.label}</p>
                      <p className="font-mono text-sm font-bold text-ink">
                        {row.value}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(row.key, row.raw ?? row.value)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink-muted hover:text-brand cursor-pointer"
                      aria-label={`Copy ${row.label}`}
                    >
                      {copiedField === row.key ? (
                        <Check className="h-3.5 w-3.5 text-brand" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              <p className="text-[11px] leading-relaxed text-ink-subtle">
                {locale === "vi"
                  ? "Lưu ý: Giữ nguyên nội dung chuyển khoản để hệ thống SePay tự động kích hoạt trong 2–5 giây."
                  : "Keep the exact transfer memo so SePay activates your account automatically within 2–5 seconds."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
