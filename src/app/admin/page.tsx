import React from "react";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  AdminPortalClient,
  type AdminPortalData,
} from "@/components/admin/AdminPortalClient";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function loadRealAdminData(): Promise<AdminPortalData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin");

  const admin = createAdminClient();
  const { data: me } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (me?.role !== "super_admin") {
    redirect("/dashboard");
  }

  const [
    { data: profiles },
    { data: wallets },
    { data: subscriptions },
    { data: orders },
    { data: sepayTxs },
    { data: orgs },
    { data: orgMembers },
    { data: exams },
    { data: syncLogs },
    { data: aiJobs },
    { data: violations },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, full_name, role, is_banned, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin.from("wallets").select("user_id, balance_vnd"),
    admin
      .from("subscriptions")
      .select(
        "user_id, plan_id, selected_skill, seat_count, writing_quota_total, writing_quota_used, speaking_quota_total, speaking_quota_used, status, expires_at"
      )
      .eq("status", "active"),
    admin
      .from("orders")
      .select("id, order_code, total_amount_vnd, paid_amount_vnd, status, created_at, paid_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("sepay_transactions")
      .select(
        "sepay_id, gateway, transfer_amount, content, code, matched_order_id, transaction_date, raw_payload"
      )
      .order("processed_at", { ascending: false })
      .limit(100),
    admin
      .from("organizations")
      .select("id, name, owner_id, seat_limit, invite_code, status, expires_at")
      .order("created_at", { ascending: false }),
    admin.from("org_members").select("org_id, user_id, role"),
    admin
      .from("exams")
      .select("slug, title, category, commit_sha, is_free_preview, is_published")
      .order("updated_at", { ascending: false }),
    admin
      .from("github_sync_logs")
      .select("id, commit_sha, pusher, status, files_modified, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("ai_grading_jobs")
      .select(
        "id, user_id, skill, status, provider_used, model_used, estimated_cost_usd, error_message, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("exam_violation_logs")
      .select("id, attempt_id, user_id, violation_type, strike_number, occurred_at")
      .order("occurred_at", { ascending: false })
      .limit(50),
  ]);

  const walletMap = new Map<string, number>();
  for (const w of wallets ?? []) {
    walletMap.set(w.user_id as string, Number(w.balance_vnd ?? 0));
  }

  const profileMap = new Map<string, { email: string; full_name: string }>();
  for (const p of profiles ?? []) {
    profileMap.set(p.id as string, {
      email: (p.email as string) ?? "",
      full_name: (p.full_name as string) || (p.email as string) || "User",
    });
  }

  const subByUser = new Map<
    string,
    {
      plan_id: string;
      selected_skill: string | null;
      seat_count: number;
      wLeft: number;
      wTotal: number;
      sLeft: number;
      sTotal: number;
    }
  >();
  for (const s of subscriptions ?? []) {
    const uid = s.user_id as string;
    if (!subByUser.has(uid)) {
      const wTotal = Number(s.writing_quota_total ?? 0);
      const wUsed = Number(s.writing_quota_used ?? 0);
      const sTotal = Number(s.speaking_quota_total ?? 0);
      const sUsed = Number(s.speaking_quota_used ?? 0);
      subByUser.set(uid, {
        plan_id: String(s.plan_id),
        selected_skill: (s.selected_skill as string | null) ?? null,
        seat_count: Number(s.seat_count ?? 1),
        wLeft: Math.max(0, wTotal - wUsed),
        wTotal,
        sLeft: Math.max(0, sTotal - sUsed),
        sTotal,
      });
    }
  }

  const paidOrders = (orders ?? []).filter((o) => o.status === "paid");
  const totalRevenueVnd = paidOrders.reduce(
    (sum, o) => sum + Number(o.paid_amount_vnd ?? o.total_amount_vnd ?? 0),
    0
  );
  const totalAiCostUsd = (aiJobs ?? []).reduce(
    (sum, j) => sum + Number(j.estimated_cost_usd ?? 0),
    0
  );
  const underpaidCount = (orders ?? []).filter(
    (o) => o.status === "underpaid"
  ).length;

  // Group revenue by month (YYYY-MM)
  const monthBuckets = new Map<string, number>();
  for (const o of paidOrders) {
    const dt = String(o.paid_at ?? o.created_at ?? "").slice(0, 7) || "Now";
    monthBuckets.set(
      dt,
      (monthBuckets.get(dt) ?? 0) + Number(o.paid_amount_vnd ?? o.total_amount_vnd ?? 0)
    );
  }
  const revenueTrend = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, revenue]) => ({ month, revenue }));

  const orderMap = new Map<string, { order_code: string; status: string }>();
  for (const o of orders ?? []) {
    orderMap.set(o.id as string, {
      order_code: o.order_code as string,
      status: o.status as string,
    });
  }

  const memberCountByOrg = new Map<string, number>();
  for (const m of orgMembers ?? []) {
    const oid = m.org_id as string;
    memberCountByOrg.set(oid, (memberCountByOrg.get(oid) ?? 0) + 1);
  }

  return {
    kpis: {
      totalRevenueVnd,
      activeSubscriptions: (subscriptions ?? []).length,
      totalUsers: (profiles ?? []).length,
      totalAiCostUsd,
      underpaidCount,
    },
    revenueTrend,
    users: (profiles ?? []).map((p) => {
      const uid = p.id as string;
      const sub = subByUser.get(uid);
      return {
        id: uid,
        email: (p.email as string) ?? "",
        full_name: (p.full_name as string) || (p.email as string) || "User",
        role: (p.role as string) ?? "student",
        is_banned: Boolean(p.is_banned),
        wallet_vnd: walletMap.get(uid) ?? 0,
        plan: sub
          ? sub.plan_id === "classroom"
            ? `Classroom (${sub.seat_count} seats)`
            : sub.plan_id === "single_skill"
            ? `Single Skill (${sub.selected_skill ?? "reading"})`
            : "Individual"
          : "Free Preview",
        writing_left: sub ? `${sub.wLeft} / ${sub.wTotal}` : "0 / 0",
        speaking_left: sub ? `${sub.sLeft} / ${sub.sTotal}` : "0 / 0",
      };
    }),
    sepayTransactions: (sepayTxs ?? []).map((tx) => {
      const matched = tx.matched_order_id
        ? orderMap.get(tx.matched_order_id as string)
        : undefined;
      return {
        sepay_id: Number(tx.sepay_id),
        order_code: matched?.order_code ?? (tx.code as string | null) ?? "UNMATCHED",
        gateway: (tx.gateway as string) || "Bank",
        amount: Number(tx.transfer_amount ?? 0),
        status: matched
          ? matched.status === "underpaid"
            ? "underpaid"
            : "matched"
          : "unmatched",
        date: String(tx.transaction_date ?? "").slice(0, 16).replace("T", " "),
        raw: (tx.raw_payload as Record<string, unknown>) ?? {},
      };
    }),
    classrooms: (orgs ?? []).map((o) => ({
      id: o.id as string,
      name: o.name as string,
      owner: profileMap.get(o.owner_id as string)?.email ?? (o.owner_id as string),
      invite_code: o.invite_code as string,
      used: memberCountByOrg.get(o.id as string) ?? 0,
      limit: Number(o.seat_limit ?? 20),
      expires: String(o.expires_at ?? "").slice(0, 10),
    })),
    syncedExams: (exams ?? []).map((e) => ({
      slug: e.slug as string,
      title: e.title as string,
      category: e.category as string,
      commit_sha: (e.commit_sha as string) ?? "",
      is_free_preview: Boolean(e.is_free_preview),
      is_published: Boolean(e.is_published),
    })),
    syncLogs: (syncLogs ?? []).map((l) => ({
      id: l.id as string,
      commit_sha: l.commit_sha as string,
      pusher: (l.pusher as string) ?? "system",
      status: l.status as string,
      files_modified: Number(l.files_modified ?? 0),
      created_at: String(l.created_at ?? "").slice(0, 16).replace("T", " "),
    })),
    aiJobs: (aiJobs ?? []).map((j) => ({
      id: j.id as string,
      user: profileMap.get(j.user_id as string)?.email ?? (j.user_id as string),
      skill: j.skill as string,
      provider: (j.provider_used as string) ?? "free-router",
      model: (j.model_used as string) ?? "—",
      status: j.status as string,
      costUsd: Number(j.estimated_cost_usd ?? 0),
      created_at: String(j.created_at ?? "").slice(0, 16).replace("T", " "),
    })),
    violations: (violations ?? []).map((v) => ({
      id: v.id as string,
      user: profileMap.get(v.user_id as string)?.email ?? (v.user_id as string),
      violation_type: v.violation_type as string,
      strike_number: Number(v.strike_number ?? 1),
      occurred_at: String(v.occurred_at ?? "").slice(0, 16).replace("T", " "),
    })),
  };
}

export default async function AdminPage() {
  const data = await loadRealAdminData();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <AdminPortalClient data={data} />
      </main>
      <Footer />
    </div>
  );
}
