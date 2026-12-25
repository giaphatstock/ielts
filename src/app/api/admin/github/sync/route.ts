import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncExamsFromGitHub } from "@/lib/github/sync";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "super_admin" && profile?.role !== "content_manager") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await syncExamsFromGitHub({
      deliveryId: `manual-${crypto.randomUUID()}`,
      commitSha: process.env.GITHUB_BRANCH ?? "main",
      pusher: user.email ?? "super_admin",
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
