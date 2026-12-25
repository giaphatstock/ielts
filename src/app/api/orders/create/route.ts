import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  calculatePlanTotalVnd,
  CLASSROOM_MIN_SEATS,
} from "@/lib/pricing";
import { buildSePayQrUrl, generateOrderCode } from "@/lib/sepay/utils";

const CartItemSchema = z.object({
  planId: z.enum(["single_skill", "classroom", "individual"]),
  selectedSkill: z.enum(["reading", "listening"]).optional(),
  seatCount: z.number().int().min(1).max(1000).default(1),
  orgName: z.string().max(120).optional(),
});

const CreateOrderSchema = z.object({
  order_type: z.enum(["plan_checkout", "wallet_topup"]),
  payment_method: z.enum(["sepay", "wallet"]).default("sepay"),
  items: z.array(CartItemSchema).optional(),
  topup_amount_vnd: z.number().int().min(50_000).max(100_000_000).optional(),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = CreateOrderSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu đơn hàng không hợp lệ", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { order_type, payment_method, items = [], topup_amount_vnd } =
      parsed.data;

    let totalAmountVnd = 0;
    const normalizedItems = items.map((item) => {
      if (item.planId === "classroom" && item.seatCount < CLASSROOM_MIN_SEATS) {
        throw new Error(
          `Gói Classroom yêu cầu tối thiểu ${CLASSROOM_MIN_SEATS} học sinh.`
        );
      }
      const lineTotal = calculatePlanTotalVnd(item.planId, item.seatCount);
      totalAmountVnd += lineTotal;
      return { ...item, totalVnd: lineTotal };
    });

    if (order_type === "wallet_topup") {
      if (!topup_amount_vnd || topup_amount_vnd < 50_000) {
        return NextResponse.json(
          { error: "Số tiền nạp ví tối thiểu là 50.000 ₫." },
          { status: 400 }
        );
      }
      totalAmountVnd = topup_amount_vnd;
    } else if (normalizedItems.length === 0) {
      return NextResponse.json(
        { error: "Giỏ hàng trống." },
        { status: 400 }
      );
    }

    const orderCode = generateOrderCode();
    const bankAcc = process.env.SEPAY_BANK_ACC ?? "0123456789";
    const bankCode = process.env.SEPAY_BANK_CODE ?? "MBBank";
    const accountName =
      process.env.SEPAY_ACCOUNT_NAME ?? "GREEN IELTS EDUCATION";

    const qrUrl = buildSePayQrUrl({
      acc: bankAcc,
      bank: bankCode,
      amount: totalAmountVnd,
      orderCode,
    });

    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    // Local preview fallback when Supabase is not yet connected
    if (!hasSupabase) {
      return NextResponse.json({
        ok: true,
        demo_mode: true,
        order_id: `demo-${orderCode}`,
        order_code: orderCode,
        order_type,
        total_amount_vnd: totalAmountVnd,
        status: "pending",
        qr_url: qrUrl,
        bank_acc: bankAcc,
        bank_code: bankCode,
        account_name: accountName,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để tạo đơn hàng." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    // Instant Wallet Payment Flow
    if (payment_method === "wallet" && order_type === "plan_checkout") {
      const { data: wallet } = await admin
        .from("wallets")
        .select("balance_vnd")
        .eq("user_id", user.id)
        .single();

      const currentBal = Number(wallet?.balance_vnd ?? 0);
      if (currentBal < totalAmountVnd) {
        return NextResponse.json(
          {
            error: `Số dư Ví không đủ (${currentBal.toLocaleString("vi-VN")} ₫). Vui lòng nạp thêm qua VietQR.`,
          },
          { status: 402 }
        );
      }

      const newBalance = currentBal - totalAmountVnd;
      await admin
        .from("wallets")
        .update({ balance_vnd: newBalance, updated_at: new Date().toISOString() })
        .eq("user_id", user.id);

      await admin.from("wallet_ledger").insert({
        user_id: user.id,
        amount_vnd: -totalAmountVnd,
        balance_after: newBalance,
        tx_type: "plan_purchase",
        reference_id: orderCode,
        note: `Thanh toán đơn ${orderCode} bằng Ví GREEN IELTS`,
      });

      const { data: orderRow, error: orderErr } = await admin
        .from("orders")
        .insert({
          order_code: orderCode,
          user_id: user.id,
          order_type,
          items_json: normalizedItems,
          total_amount_vnd: totalAmountVnd,
          paid_amount_vnd: totalAmountVnd,
          status: "paid",
          paid_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (orderErr) throw new Error(orderErr.message);

      // Provision subscriptions
      for (const item of normalizedItems) {
        const expiresAt = new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000
        ).toISOString();
        const writingQuota =
          item.planId === "individual"
            ? 16
            : item.planId === "classroom"
            ? 8
            : 0;
        const speakingQuota =
          item.planId === "individual"
            ? 12
            : item.planId === "classroom"
            ? 4
            : 0;

        await admin.from("subscriptions").insert({
          user_id: user.id,
          plan_id: item.planId,
          selected_skill:
            item.planId === "single_skill"
              ? item.selectedSkill ?? "reading"
              : null,
          seat_count: item.seatCount,
          writing_quota_total: writingQuota,
          speaking_quota_total: speakingQuota,
          status: "active",
          expires_at: expiresAt,
        });
      }

      return NextResponse.json({
        ok: true,
        paid_via_wallet: true,
        order_id: orderRow.id,
        order_code: orderCode,
        total_amount_vnd: totalAmountVnd,
        status: "paid",
      });
    }

    // Standard SePay VietQR Pending Order
    const { data: orderRow, error: insertErr } = await admin
      .from("orders")
      .insert({
        order_code: orderCode,
        user_id: user.id,
        order_type,
        items_json: normalizedItems,
        total_amount_vnd: totalAmountVnd,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertErr || !orderRow) {
      throw new Error(insertErr?.message ?? "Failed to create order");
    }

    return NextResponse.json({
      ok: true,
      order_id: orderRow.id,
      order_code: orderCode,
      order_type,
      total_amount_vnd: totalAmountVnd,
      status: "pending",
      qr_url: qrUrl,
      bank_acc: bankAcc,
      bank_code: bankCode,
      account_name: accountName,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order creation failed" },
      { status: 500 }
    );
  }
}
