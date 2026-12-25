import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  extractOrderCode,
  verifySePayWebhookAuth,
} from "@/lib/sepay/utils";

const SePayPayloadSchema = z.object({
  id: z.number().int(),
  gateway: z.string().optional().default(""),
  transactionDate: z.string().optional(),
  accountNumber: z.string().optional().default(""),
  subAccount: z.string().nullable().optional(),
  code: z.string().nullable().optional(),
  content: z.string().optional().default(""),
  transferType: z.string(),
  transferAmount: z.number().nonnegative(),
  accumulated: z.number().optional().default(0),
  referenceCode: z.string().nullable().optional(),
});

/**
 * SePay Automated Banking Webhook Endpoint
 * - Verifies HMAC-SHA256 or Apikey via SEPAY_AUTH_MODE
 * - Validates transferType === 'in'
 * - Extracts GRN[A-Z0-9]{8} order code
 * - Executes idempotent rpc_process_sepay_payment in PostgreSQL
 * - Returns exact HTTP 200 {"success": true} for valid/duplicate webhooks
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();

    if (!verifySePayWebhookAuth(request.headers, rawBody)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized webhook signature" },
        { status: 401 }
      );
    }

    const json = JSON.parse(rawBody);
    const parsed = SePayPayloadSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid SePay payload" },
        { status: 400 }
      );
    }

    const tx = parsed.data;
    const orderCode = extractOrderCode(tx.code, tx.content);

    const admin = createAdminClient();
    const { error } = await admin.rpc("rpc_process_sepay_payment", {
      p_sepay_id: tx.id,
      p_gateway: tx.gateway,
      p_transaction_date: tx.transactionDate
        ? new Date(tx.transactionDate).toISOString()
        : new Date().toISOString(),
      p_account_number: tx.accountNumber,
      p_sub_account: tx.subAccount ?? null,
      p_code: tx.code ?? null,
      p_transfer_type: tx.transferType,
      p_transfer_amount: Math.round(tx.transferAmount),
      p_accumulated: Math.round(tx.accumulated),
      p_content: tx.content,
      p_reference_code: tx.referenceCode ?? null,
      p_order_code: orderCode,
      p_raw_payload: json,
    });

    if (error) {
      console.error("[SePay RPC error]", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // Exact SePay required response contract
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("[SePay Webhook error]", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
