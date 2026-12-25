import React from "react";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  ClassroomClient,
  type ClassroomWorkspaceData,
} from "@/components/classroom/ClassroomClient";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSeedExams } from "@/lib/ielts/seed-loader";

export const dynamic = "force-dynamic";

async function loadClassroomData(): Promise<ClassroomWorkspaceData | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/classroom");

  const admin = createAdminClient();
  const { data: orgs } = await admin
    .from("organizations")
    .select("id, name, seat_limit, invite_code, expires_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1);

  const org = orgs?.[0];
  if (!org) return null;

  const { data: members } = await admin
    .from("org_members")
    .select("user_id, role")
    .eq("org_id", org.id);

  const memberIds = (members ?? []).map((m) => m.user_id as string);

  const [{ data: profiles }, { data: subs }, { data: attempts }, { data: violations }] =
    memberIds.length > 0
      ? await Promise.all([
          admin
            .from("profiles")
            .select("id, full_name, email")
            .in("id", memberIds),
          admin
            .from("subscriptions")
            .select(
              "user_id, writing_quota_total, writing_quota_used, speaking_quota_total, speaking_quota_used"
            )
            .in("user_id", memberIds)
            .eq("status", "active"),
          admin
            .from("exam_attempts")
            .select("user_id, overall_band")
            .in("user_id", memberIds)
            .not("overall_band", "is", null),
          admin
            .from("exam_violation_logs")
            .select("user_id")
            .in("user_id", memberIds),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const roster = (profiles ?? []).map((p) => {
    const uid = p.id as string;
    const sub = (subs ?? []).find((s) => s.user_id === uid);
    const userAttempts = (attempts ?? []).filter((a) => a.user_id === uid);
    const latestBand =
      userAttempts.length > 0
        ? Number(userAttempts[userAttempts.length - 1]?.overall_band ?? 0)
        : 0;
    const violationCount = (violations ?? []).filter(
      (v) => v.user_id === uid
    ).length;

    const wTotal = Number(sub?.writing_quota_total ?? 8);
    const wUsed = Number(sub?.writing_quota_used ?? 0);
    const sTotal = Number(sub?.speaking_quota_total ?? 4);
    const sUsed = Number(sub?.speaking_quota_used ?? 0);

    return {
      id: uid,
      name: (p.full_name as string) || (p.email as string) || "Student",
      email: (p.email as string) ?? "",
      writingRemaining: Math.max(0, wTotal - wUsed),
      writingTotal: wTotal,
      speakingRemaining: Math.max(0, sTotal - sUsed),
      speakingTotal: sTotal,
      latestBand,
      violations: violationCount,
    };
  });

  return {
    orgName: org.name as string,
    inviteCode: org.invite_code as string,
    seatLimit: Number(org.seat_limit ?? 20),
    seatsUsed: roster.length,
    roster,
  };
}

export default async function ClassroomPage() {
  const classroom = await loadClassroomData();
  const availableExams = loadSeedExams().map((e) => ({
    slug: e.manifest.slug,
    title: e.manifest.title,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <ClassroomClient
          classroom={classroom}
          availableExams={availableExams}
        />
      </main>
      <Footer />
    </div>
  );
}
