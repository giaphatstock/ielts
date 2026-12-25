import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Generates a Supabase Storage Presigned Upload URL for Speaking audio recordings
 * so large audio files bypass Vercel's 4.5MB serverless body limit.
 */
export async function POST(request: Request) {
  try {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      return NextResponse.json(
        { error: "Supabase Storage not configured" },
        { status: 503 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { attempt_id } = (await request.json()) as { attempt_id?: string };
    const safeAttempt = (attempt_id ?? "session").replace(/[^a-zA-Z0-9_-]/g, "");
    const objectPath = `${user.id}/${safeAttempt}-${Date.now()}.webm`;

    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("speaking-recordings")
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create presigned upload URL" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      path: objectPath,
      signedUrl: data.signedUrl,
      token: data.token,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Presign failed" },
      { status: 500 }
    );
  }
}
