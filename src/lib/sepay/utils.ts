import crypto from "node:crypto";

const ORDER_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateOrderCode(): string {
  const bytes = crypto.randomBytes(8);
  let suffix = "";
  for (let i = 0; i < 8; i++) {
    suffix += ORDER_CODE_CHARS[bytes[i]! % ORDER_CODE_CHARS.length];
  }
  return `GRN${suffix}`;
}

export function extractOrderCode(
  code?: string | null,
  content?: string | null
): string | null {
  const combined = `${code ?? ""} ${content ?? ""}`;
  const match = /GRN[A-Z0-9]{8}/i.exec(combined);
  return match ? match[0].toUpperCase() : null;
}

export function buildSePayQrUrl(params: {
  acc: string;
  bank: string;
  amount: number;
  orderCode: string;
}): string {
  const q = new URLSearchParams({
    acc: params.acc,
    bank: params.bank,
    amount: String(Math.round(params.amount)),
    des: params.orderCode,
    template: "compact",
  });
  return `https://qr.sepay.vn/img?${q.toString()}`;
}

/**
 * Verifies SePay webhook authenticity using either:
 * - SEPAY_AUTH_MODE=hmac (X-SePay-Signature + X-SePay-Timestamp over `${ts}.${rawBody}`)
 * - SEPAY_AUTH_MODE=apikey (Authorization: Apikey ${SEPAY_API_KEY})
 */
export function verifySePayWebhookAuth(
  headers: Headers,
  rawBody: string
): boolean {
  const mode = (process.env.SEPAY_AUTH_MODE ?? "apikey").toLowerCase();

  if (mode === "hmac") {
    const secret = process.env.SEPAY_WEBHOOK_SECRET;
    const signature = headers.get("x-sepay-signature");
    const timestamp = headers.get("x-sepay-timestamp");
    if (!secret || !signature || !timestamp) return false;

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${timestamp}.${rawBody}`)
      .digest("hex");

    const sigBuf = Buffer.from(signature.trim(), "utf-8");
    const expBuf = Buffer.from(expected, "utf-8");
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  // Default: Authorization: Apikey <key>
  const expectedKey = process.env.SEPAY_API_KEY;
  const authHeader = headers.get("authorization") ?? "";
  if (!expectedKey) return false;

  const expectedHeader = `Apikey ${expectedKey}`;
  const aBuf = Buffer.from(authHeader.trim(), "utf-8");
  const eBuf = Buffer.from(expectedHeader, "utf-8");
  if (aBuf.length !== eBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, eBuf);
}
