import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncExamsFromGitHub } from "@/lib/github/sync";
import { importCommunityGitHubExams } from "@/lib/github/community-importer";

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

    // 1. Always sync open-source CC-BY-4.0 GitHub IELTS exams (works with zero GITHUB_TOKEN!)
    const communityRes = await importCommunityGitHubExams();

    // 2. Also sync private/custom GITHUB_REPO if GITHUB_TOKEN is configured
    let privateSynced: string[] = [];
    if (process.env.GITHUB_TOKEN && process.env.GITHUB_REPO) {
      try {
        const priv = await syncExamsFromGitHub({
          deliveryId: `manual-${crypto.randomUUID()}`,
          commitSha: process.env.GITHUB_BRANCH ?? "main",
          pusher: user.email ?? "super_admin",
        });
        privateSynced = priv.syncedExams;
      } catch {
        // Keep community sync result even if private repo layout differs
      }
    }

    return NextResponse.json({
      ok: true,
      syncedExams: [...communityRes.syncedExams, ...privateSynced],
      errors: communityRes.errors,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
