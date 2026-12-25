import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSeedExamBySlug } from "@/lib/ielts/seed-loader";
import {
  gradeObjectiveQuestion,
  rawScoreToBand,
  type GradedQuestionResult,
} from "@/lib/ielts/grader";
import type { AnswerKeyEntry } from "@/lib/ielts/exam-schema";

const GradeObjectiveSchema = z.object({
  exam_slug: z.string().min(1),
  skill: z.enum(["reading", "listening"]),
  exam_type: z.enum(["academic", "general_training"]).default("academic"),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  auto_submitted_violation: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: attemptId } = await context.params;
    const raw = await request.json();
    const parsed = GradeObjectiveSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid grading payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { exam_slug, skill, exam_type, answers, auto_submitted_violation } =
      parsed.data;

    let answerKeys: AnswerKeyEntry[] = [];

    // 1. Try Supabase server-side exam_answer_keys (service_role only)
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      try {
        const admin = createAdminClient();
        const { data: exam } = await admin
          .from("exams")
          .select("id")
          .eq("slug", exam_slug)
          .maybeSingle();

        if (exam?.id) {
          const { data: sections } = await admin
            .from("exam_sections")
            .select("id")
            .eq("exam_id", exam.id)
            .eq("skill", skill);

          const sectionIds = (sections ?? []).map((s) => s.id as string);
          if (sectionIds.length > 0) {
            const { data: keyRows } = await admin
              .from("exam_answer_keys")
              .select("answers_json")
              .in("section_id", sectionIds);

            for (const row of keyRows ?? []) {
              const keys = (row.answers_json as { answer_keys?: AnswerKeyEntry[] })
                ?.answer_keys;
              if (Array.isArray(keys)) {
                answerKeys.push(...keys);
              }
            }
          }
        }
      } catch {
        // Fallback to local seed repo if DB not seeded yet
      }
    }

    // 2. Fallback to local seed repository (strictly server-side!)
    if (answerKeys.length === 0) {
      const seedExam = loadSeedExamBySlug(exam_slug);
      if (!seedExam) {
        return NextResponse.json({ error: "Exam not found" }, { status: 404 });
      }
      if (skill === "reading" && seedExam.reading) {
        answerKeys = seedExam.reading.passages.flatMap((p) => p.answer_keys);
      } else if (skill === "listening" && seedExam.listening) {
        answerKeys = seedExam.listening.parts.flatMap((p) => p.answer_keys);
      }
    }

    answerKeys.sort((a, b) => a.question_number - b.question_number);

    const breakdown: GradedQuestionResult[] = answerKeys.map((key) => {
      const userVal = answers[String(key.question_number)];
      return gradeObjectiveQuestion(userVal, key);
    });

    const correctCount = breakdown.filter((b) => b.is_correct).length;
    const totalQuestions = breakdown.length;
    const bandVariant =
      skill === "listening"
        ? "listening"
        : exam_type === "general_training"
        ? "gt_reading"
        : "academic_reading";

    const bandScore = rawScoreToBand(correctCount, totalQuestions, bandVariant);

    // Update exam_attempts if valid UUID & Supabase configured
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        attemptId
      );
    if (
      isUuid &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      const admin = createAdminClient();
      await admin
        .from("exam_attempts")
        .update({
          status: auto_submitted_violation
            ? "auto_submitted_violation"
            : "completed",
          submitted_at: new Date().toISOString(),
          user_answers_json: answers,
          scores_json: {
            skill,
            correct: correctCount,
            total: totalQuestions,
            band: bandScore,
          },
          overall_band: bandScore,
        })
        .eq("id", attemptId);
    }

    return NextResponse.json({
      ok: true,
      attempt_id: attemptId,
      skill,
      correct: correctCount,
      total: totalQuestions,
      band: bandScore,
      breakdown,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Grading failed" },
      { status: 500 }
    );
  }
}
