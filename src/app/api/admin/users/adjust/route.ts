import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const AdminAdjustUserSchema = z.object({
  target_user_id: z.string().uuid(),
  wallet_delta_vnd: z.number().int().default(0),
  writing_quota_delta: z.number().int().default(0),
  speaking_quota_delta: z.number().int().default(0),
  extend_days: z.number().int().default(0),
  new_role: z
    .enum(["student", "org_admin", "content_manager", "super_admin"])
    .nullable()
    .optional(),
  is_banned: z.boolean().nullable().optional(),
  reason: z.string().min(3, "Lý do audit phải tối thiểu 3 ký tự"),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = AdminAdjustUserSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu không hợp lệ", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      return NextResponse.json({
        ok: true,
        demo_mode: true,
        message: "Demo mode: adjustment simulated",
      });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("rpc_admin_adjust_user", {
      p_admin_id: user.id,
      p_target_user_id: parsed.data.target_user_id,
      p_wallet_delta_vnd: parsed.data.wallet_delta_vnd,
      p_writing_quota_delta: parsed.data.writing_quota_delta,
      p_speaking_quota_delta: parsed.data.speaking_quota_delta,
      p_extend_days: parsed.data.extend_days,
      p_new_role: parsed.data.new_role ?? null,
      p_is_banned: parsed.data.is_banned ?? null,
      p_reason: parsed.data.reason,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    return NextResponse.json({ ok: true, result: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Adjustment failed" },
      { status: 500 }
    );
  }
}
