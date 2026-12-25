import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSeedExamBySlug } from "@/lib/ielts/seed-loader";
import { generateStructuredJson } from "@/lib/ai/llm-router";
import { WritingGradingOutputSchema } from "@/lib/ai/rubric-schemas";
import { calculateWritingBand, countIeltsWords } from "@/lib/ielts/grader";
import type { ConsumeQuotaRpcResult } from "@/types/database";

const WritingGradeRequestSchema = z.object({
  attempt_id: z.string().min(1),
  exam_slug: z.string().min(1),
  task1_essay: z.string().default(""),
  task2_essay: z.string().default(""),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = WritingGradeRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid writing submission payload" },
        { status: 400 }
      );
    }

    const { attempt_id, exam_slug, task1_essay, task2_essay } = parsed.data;
    const t1Words = countIeltsWords(task1_essay);
    const t2Words = countIeltsWords(task2_essay);

    if (t1Words < 20 && t2Words < 20) {
      return NextResponse.json(
        {
          error:
            "Vui lòng viết ít nhất 20 từ cho Task 1 hoặc Task 2 trước khi chấm AI.",
        },
        { status: 400 }
      );
    }

    let userId: string | null = null;
    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    // 1. Atomic quota check via rpc_consume_ai_quota when authenticated
    if (hasSupabase) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        userId = user.id;
        const admin = createAdminClient();
        const { data: quotaRes } = await admin.rpc("rpc_consume_ai_quota", {
          p_user_id: user.id,
          p_skill: "writing",
        });

        const quota = quotaRes as ConsumeQuotaRpcResult | null;
        if (quota && !quota.allowed) {
          return NextResponse.json(
            {
              error:
                "Bạn đã hết lượt chấm Full Writing AI. Vui lòng nâng cấp gói Individual/Classroom hoặc nạp Ví.",
              code: "INSUFFICIENT_QUOTA",
            },
            { status: 402 }
          );
        }
      }
    }

    // 2. Load synchronized grading_context (server-side only)
    const seedExam = loadSeedExamBySlug(exam_slug);
    const t1Context = seedExam?.writing?.tasks.find((t) => t.part_number === 1);
    const t2Context = seedExam?.writing?.tasks.find((t) => t.part_number === 2);

    const systemPrompt = `You are a certified Senior IELTS Academic Writing Examiner.
Evaluate the candidate's essay(s) strictly against official IELTS 4-criteria Band Descriptors:
- Task Achievement / Task Response (TR)
- Coherence and Cohesion (CC)
- Lexical Resource (LR)
- Grammatical Range and Accuracy (GRA)

Return STRICT JSON matching this structure:
{
  "task1": {
    "task_achievement_or_response": number (0-9 in 0.5 steps),
    "coherence_and_cohesion": number,
    "lexical_resource": number,
    "grammatical_range_and_accuracy": number,
    "task_band": number,
    "summary_vi": "Detailed examiner summary in Vietnamese",
    "summary_en": "Detailed examiner summary in English",
    "annotations": [
      { "original": "exact sentence/phrase from student", "correction": "improved version", "category": "TR"|"CC"|"LR"|"GRA", "explanation_vi": "Vietnamese explanation" }
    ],
    "vocabulary_highlights": ["strong collocation or academic word"],
    "upgraded_band_8_essay": "Full Band 8.0+ upgraded essay preserving the student's original ideas"
  },
  "task2": { ...same structure if task2 essay provided... },
  "overall_writing_band": number
}`;

    const userPrompt = `
=== TASK 1 PROMPT & RUBRIC CONTEXT ===
Prompt: ${t1Context?.prompt ?? "N/A"}
Key Data: ${JSON.stringify(t1Context?.grading_context.key_data_or_arguments ?? [])}
Rubric Anchors: ${t1Context?.grading_context.rubric_anchors ?? ""}
Candidate Task 1 (${t1Words} words):
${task1_essay || "(Not submitted)"}

=== TASK 2 PROMPT & RUBRIC CONTEXT ===
Prompt: ${t2Context?.prompt ?? "N/A"}
Key Arguments: ${JSON.stringify(t2Context?.grading_context.key_data_or_arguments ?? [])}
Rubric Anchors: ${t2Context?.grading_context.rubric_anchors ?? ""}
Candidate Task 2 (${t2Words} words):
${task2_essay || "(Not submitted)"}
`;

    const llmResult = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: WritingGradingOutputSchema,
      temperature: 0.2,
    });

    const data = llmResult.data;
    // Enforce official IELTS Writing weighted formula only when BOTH tasks are submitted
    if (t1Words >= 20 && t2Words >= 20 && data.task1 && data.task2) {
      data.overall_writing_band = calculateWritingBand(
        data.task1.task_band,
        data.task2.task_band
      );
    } else if (t2Words >= 20 && data.task2) {
      data.overall_writing_band = data.task2.task_band;
    } else if (t1Words >= 20 && data.task1) {
      data.overall_writing_band = data.task1.task_band;
    }

    // Log AI job to Supabase if valid UUID attempt
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        attempt_id
      );
    if (hasSupabase && userId && isUuid) {
      const admin = createAdminClient();
      await admin.from("ai_grading_jobs").insert({
        attempt_id,
        user_id: userId,
        skill: "writing",
        status: "completed",
        provider_used: llmResult.provider,
        model_used: llmResult.model,
        prompt_tokens: llmResult.promptTokens,
        completion_tokens: llmResult.completionTokens,
        estimated_cost_usd: llmResult.estimatedCostUsd,
        result_json: data,
        completed_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      ok: true,
      provider: llmResult.provider,
      model: llmResult.model,
      ...data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "AI Writing grading failed",
      },
      { status: 500 }
    );
  }
}
