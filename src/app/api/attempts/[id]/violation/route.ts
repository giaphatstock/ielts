import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const ViolationPayloadSchema = z.object({
  violation_type: z.enum([
    "exit_fullscreen",
    "tab_switch",
    "window_blur",
    "devtools_attempt",
  ]),
  strike_number: z.number().int().min(1).max(3),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: attemptId } = await context.params;
    const body = await request.json();
    const parsed = ViolationPayloadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid violation payload" },
        { status: 400 }
      );
    }

    // If running in local seed preview mode (non-UUID attemptId or Supabase not configured)
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        attemptId
      );
    if (!isUuid || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
      return NextResponse.json({
        ok: true,
        logged: "local_preview",
        strike_number: parsed.data.strike_number,
      });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await supabase.from("exam_violation_logs").insert({
      attempt_id: attemptId,
      user_id: user.id,
      violation_type: parsed.data.violation_type,
      strike_number: parsed.data.strike_number,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, strike_number: parsed.data.strike_number });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to log violation" },
      { status: 500 }
    );
  }
}
