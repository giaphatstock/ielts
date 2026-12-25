import crypto from "node:crypto";
import { NextResponse, after } from "next/server";
import { syncExamsFromGitHub } from "@/lib/github/sync";
import { createAdminClient } from "@/lib/supabase/admin";

function verifyGitHubSignature(
  rawBody: Buffer,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const expected = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex")}`;

  const sigBuf = Buffer.from(signatureHeader, "utf-8");
  const expBuf = Buffer.from(expected, "utf-8");
  if (sigBuf.length !== expBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "GITHUB_WEBHOOK_SECRET is not configured" },
      { status: 500 }
    );
  }

  const rawArrayBuffer = await request.arrayBuffer();
  const rawBuffer = Buffer.from(rawArrayBuffer);
  const signature = request.headers.get("x-hub-signature-256");
  const deliveryId = request.headers.get("x-github-delivery") ?? crypto.randomUUID();
  const eventType = request.headers.get("x-github-event");

  if (!verifyGitHubSignature(rawBuffer, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (eventType === "ping") {
    return NextResponse.json({ ok: true, event: "ping" });
  }

  if (eventType !== "push") {
    return NextResponse.json({ ok: true, ignored: eventType });
  }

  const payload = JSON.parse(rawBuffer.toString("utf-8")) as {
    after?: string;
    pusher?: { name?: string };
    commits?: { added?: string[]; modified?: string[]; removed?: string[] }[];
  };

  // Deduplicate delivery_id
  const supabase = createAdminClient();
  const { data: existing } = await supabase
    .from("github_sync_logs")
    .select("id")
    .eq("delivery_id", deliveryId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const changedSlugs = new Set<string>();
  for (const commit of payload.commits ?? []) {
    for (const file of [
      ...(commit.added ?? []),
      ...(commit.modified ?? []),
      ...(commit.removed ?? []),
    ]) {
      const match = /^exams\/([a-z0-9-]+)\//.exec(file);
      if (match?.[1]) changedSlugs.add(match[1]);
    }
  }

  const commitSha = payload.after ?? process.env.GITHUB_BRANCH ?? "main";
  const pusher = payload.pusher?.name ?? "github-webhook";

  // Return 200 OK immediately and run heavy GitHub sync inside Next.js after()
  after(async () => {
    try {
      await syncExamsFromGitHub({
        deliveryId,
        commitSha,
        pusher,
        targetSlugs: changedSlugs.size > 0 ? Array.from(changedSlugs) : undefined,
      });
    } catch (err) {
      console.error("[GitHub Webhook after() sync error]", err);
    }
  });

  return NextResponse.json({
    ok: true,
    queued: true,
    deliveryId,
    commitSha,
    targetSlugs: Array.from(changedSlugs),
  });
}
