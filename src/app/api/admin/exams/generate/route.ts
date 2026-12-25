import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateStructuredJson } from "@/lib/ai/llm-router";
import {
  ReadingPassageSchema,
  WritingTaskSchema,
  SpeakingFileSchema,
} from "@/lib/ielts/exam-schema";

const GenerateExamRequestSchema = z.object({
  topic: z.string().min(3).max(160),
  category: z.enum(["full_mock", "practice_set", "forecast_2026"]).default("forecast_2026"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

const GeneratedBundleSchema = z.object({
  title: z.string(),
  slug: z.string(),
  reading_passage: ReadingPassageSchema,
  writing_task1: WritingTaskSchema,
  writing_task2: WritingTaskSchema,
  speaking: SpeakingFileSchema,
});

export async function POST(request: Request) {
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

    const raw = await request.json();
    const parsed = GenerateExamRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid topic" }, { status: 400 });
    }

    const { topic, category, difficulty } = parsed.data;

    const systemPrompt = `You are a Senior Cambridge-trained IELTS Academic Exam Author.
Generate an ORIGINAL, copyright-free IELTS Academic exam bundle about the requested topic.
Return STRICT JSON matching this exact structure:
{
  "title": "GREEN IELTS Academic — <Topic Title>",
  "slug": "ai-ielts-<short-kebab-slug>",
  "reading_passage": {
    "part_number": 1,
    "title": string,
    "subtitle": string,
    "duration_seconds": 1200,
    "paragraphs": [ { "label": "A", "text": "80-120 words academic paragraph" }, { "label": "B", "text": "..." }, { "label": "C", "text": "..." }, { "label": "D", "text": "..." } ],
    "question_groups": [
      {
        "id": "g1-tfng",
        "type": "tfng",
        "instruction": "Do the following statements agree with the information in the passage? Choose TRUE, FALSE, or NOT GIVEN.",
        "range": [1, 4],
        "questions": [ { "number": 1, "prompt": "..." }, { "number": 2, "prompt": "..." }, { "number": 3, "prompt": "..." }, { "number": 4, "prompt": "..." } ]
      },
      {
        "id": "g2-mcq",
        "type": "mcq_single",
        "instruction": "Choose the correct letter, A, B, C or D.",
        "range": [5, 7],
        "questions": [ { "number": 5, "prompt": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."] }, ... ]
      },
      {
        "id": "g3-short",
        "type": "short_answer",
        "instruction": "Answer the questions below. Write NO MORE THAN TWO WORDS.",
        "range": [8, 10],
        "word_limit": 2,
        "questions": [ { "number": 8, "prompt": "..." }, { "number": 9, "prompt": "..." }, { "number": 10, "prompt": "..." } ]
      }
    ],
    "answer_keys": [
      { "question_number": 1, "accepted": ["TRUE"], "explanation": "...", "explanation_vi": "..." }
    ]
  },
  "writing_task1": {
    "part_number": 1,
    "title": "Academic Writing Task 1 — ...",
    "min_words": 150,
    "recommended_minutes": 20,
    "prompt": "Detailed data table & summary instruction...",
    "grading_context": {
      "task_type": "Academic Task 1",
      "key_data_or_arguments": ["trend 1", "trend 2"],
      "rubric_anchors": "Band 7+ overview & comparisons",
      "sample_band_8_5": "Full 170-word Band 8.5 sample essay"
    }
  },
  "writing_task2": {
    "part_number": 2,
    "title": "Academic Writing Task 2 — ...",
    "min_words": 250,
    "recommended_minutes": 40,
    "prompt": "Full IELTS Task 2 essay prompt...",
    "grading_context": {
      "task_type": "Academic Task 2",
      "key_data_or_arguments": ["arg 1", "arg 2"],
      "rubric_anchors": "Balanced argument + clear position",
      "sample_band_8_5": "Full 280-word Band 8.5 sample essay"
    }
  },
  "speaking": {
    "duration_seconds": 840,
    "part1": { "topic": "...", "questions": ["q1", "q2", "q3", "q4"] },
    "part2": { "title": "...", "cue_card_prompt": "...", "bullet_points": ["b1", "b2", "b3", "b4"], "closing_line": "You will have one minute to prepare.", "prep_seconds": 60, "speak_seconds": 120 },
    "part3": { "topic": "...", "questions": ["q1", "q2", "q3"] },
    "grading_context": {
      "examiner_follow_up_probes": ["Why do you think so?"],
      "target_vocabulary": ["term 1", "term 2", "term 3"],
      "rubric_anchors": "Official 4-criteria Speaking rubric",
      "sample_band_8_5_outline": "Outline..."
    }
  }
}`;

    const llm = await generateStructuredJson({
      systemPrompt,
      userPrompt: `Create a high-quality ${difficulty} difficulty IELTS Academic exam on topic: "${topic}". Ensure answer_keys has entries for every question 1 through 10.`,
      schema: GeneratedBundleSchema,
      temperature: 0.5,
    });

    const bundle = llm.data;
    const cleanSlug =
      bundle.slug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString(36).slice(-4);

    const admin = createAdminClient();
    const { data: examRow, error: examErr } = await admin
      .from("exams")
      .insert({
        slug: cleanSlug,
        title: bundle.title,
        source_path: `ai-generated/${cleanSlug}`,
        commit_sha: `ai-${llm.provider}`,
        exam_type: "academic",
        category,
        skills_available: ["reading", "writing", "speaking"],
        difficulty,
        is_free_preview: true,
        is_published: true,
      })
      .select("id")
      .single();

    if (examErr || !examRow) {
      throw new Error(examErr?.message ?? "Failed to save generated exam");
    }

    const examId = examRow.id as string;

    // 1. Reading
    const { answer_keys, ...publicPassage } = bundle.reading_passage;
    const { data: rSec } = await admin
      .from("exam_sections")
      .insert({
        exam_id: examId,
        skill: "reading",
        part_number: 1,
        title: bundle.reading_passage.title,
        duration_seconds: 1200,
        content_json: publicPassage,
      })
      .select("id")
      .single();
    if (rSec?.id) {
      await admin.from("exam_answer_keys").insert({
        section_id: rSec.id,
        commit_sha: `ai-${llm.provider}`,
        answers_json: { answer_keys },
      });
    }

    // 2. Writing Tasks 1 & 2
    for (const task of [bundle.writing_task1, bundle.writing_task2]) {
      const { grading_context, ...pubTask } = task;
      const { data: wSec } = await admin
        .from("exam_sections")
        .insert({
          exam_id: examId,
          skill: "writing",
          part_number: task.part_number,
          title: task.title,
          duration_seconds: task.recommended_minutes * 60,
          content_json: pubTask,
        })
        .select("id")
        .single();
      if (wSec?.id) {
        await admin.from("exam_answer_keys").insert({
          section_id: wSec.id,
          commit_sha: `ai-${llm.provider}`,
          answers_json: { prompt: task.prompt, grading_context },
        });
      }
    }

    // 3. Speaking
    const { grading_context: spCtx, ...pubSp } = bundle.speaking;
    const { data: sSec } = await admin
      .from("exam_sections")
      .insert({
        exam_id: examId,
        skill: "speaking",
        part_number: 1,
        title: `Speaking — ${bundle.speaking.part2.title}`,
        duration_seconds: bundle.speaking.duration_seconds,
        content_json: pubSp,
      })
      .select("id")
      .single();
    if (sSec?.id) {
      await admin.from("exam_answer_keys").insert({
        section_id: sSec.id,
        commit_sha: `ai-${llm.provider}`,
        answers_json: {
          part1: bundle.speaking.part1,
          part2: bundle.speaking.part2,
          part3: bundle.speaking.part3,
          grading_context: spCtx,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      slug: cleanSlug,
      title: bundle.title,
      provider: llm.provider,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate exam" },
      { status: 500 }
    );
  }
}
