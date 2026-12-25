import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  DashboardClient,
  type DashboardData,
} from "@/components/dashboard/DashboardClient";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function loadDashboardData(): Promise<DashboardData> {
  const fallback: DashboardData = {
    fullName: "Học viên",
    email: "",
    planName: "Free Preview",
    daysLeft: 0,
    writingRemaining: 0,
    writingTotal: 0,
    speakingRemaining: 0,
    speakingTotal: 0,
    walletBalanceVnd: 0,
    bandHistory: [],
  };

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return fallback;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fallback;

    const [{ data: profile }, { data: wallet }, { data: subs }, { data: attempts }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("wallets")
          .select("balance_vnd")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("subscriptions")
          .select(
            "plan_id, writing_quota_total, writing_quota_used, speaking_quota_total, speaking_quota_used, expires_at"
          )
          .eq("user_id", user.id)
          .eq("status", "active")
          .gt("expires_at", new Date().toISOString())
          .order("expires_at", { ascending: false })
          .limit(1),
        supabase
          .from("exam_attempts")
          .select("overall_band, submitted_at")
          .eq("user_id", user.id)
          .not("overall_band", "is", null)
          .order("submitted_at", { ascending: true })
          .limit(10),
      ]);

    const activeSub = subs?.[0];
    const planLabelMap: Record<string, string> = {
      single_skill: "Single Skill",
      individual: "Individual",
      classroom: "Classroom",
    };

    const daysLeft = activeSub?.expires_at
      ? Math.max(
          0,
          Math.ceil(
            (new Date(activeSub.expires_at as string).getTime() - Date.now()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 0;

    return {
      fullName:
        (profile?.full_name as string | null) ||
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Học viên",
      email: (profile?.email as string | null) || user.email || "",
      planName: activeSub?.plan_id
        ? planLabelMap[activeSub.plan_id as string] ?? String(activeSub.plan_id)
        : "Free Preview",
      daysLeft,
      writingTotal: Number(activeSub?.writing_quota_total ?? 0),
      writingRemaining: Math.max(
        0,
        Number(activeSub?.writing_quota_total ?? 0) -
          Number(activeSub?.writing_quota_used ?? 0)
      ),
      speakingTotal: Number(activeSub?.speaking_quota_total ?? 0),
      speakingRemaining: Math.max(
        0,
        Number(activeSub?.speaking_quota_total ?? 0) -
          Number(activeSub?.speaking_quota_used ?? 0)
      ),
      walletBalanceVnd: Number(wallet?.balance_vnd ?? 0),
      bandHistory: (attempts ?? []).map((a, idx) => ({
        test: `Test ${idx + 1}`,
        band: Number(a.overall_band ?? 0),
      })),
    };
  } catch {
    return fallback;
  }
}

export default async function DashboardPage() {
  const data = await loadDashboardData();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <DashboardClient data={data} />
      </main>
      <Footer />
    </div>
  );
}
