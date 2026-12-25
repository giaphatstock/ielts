import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadSeedExamBySlug } from "@/lib/ielts/seed-loader";
import {
  ExamWorkspace,
  type PublicListeningPart,
  type PublicReadingPassage,
  type PublicWritingTask,
} from "@/components/exam/ExamWorkspace";

export const dynamic = "force-dynamic";

export default async function ExamSkillPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; skill: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { slug, skill } = await params;
  const { mode: rawMode } = await searchParams;

  if (skill !== "reading" && skill !== "listening" && skill !== "writing") {
    notFound();
  }

  const mode = rawMode === "full_test" ? "full_test" : "practice";

  // 1. Load live exam + sanitized public exam_sections directly from Supabase
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const { data: exam } = await supabase
        .from("exams")
        .select("id, slug, title, exam_type")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (exam?.id) {
        const { data: sections } = await supabase
          .from("exam_sections")
          .select("part_number, title, duration_seconds, audio_url, content_json")
          .eq("exam_id", exam.id)
          .eq("skill", skill)
          .order("part_number", { ascending: true });

        if (sections && sections.length > 0) {
          const totalDuration = sections.reduce(
            (sum, s) => sum + Number(s.duration_seconds ?? 1200),
            0
          );

          const readingPassages =
            skill === "reading"
              ? sections.map((s) => s.content_json as PublicReadingPassage)
              : [];

          const listeningParts =
            skill === "listening"
              ? sections.map((s) => ({
                  ...(s.content_json as PublicListeningPart),
                  audio_url:
                    (s.audio_url as string | null) ??
                    (s.content_json as PublicListeningPart).audio_url,
                }))
              : [];

          const writingTasks =
            skill === "writing"
              ? sections.map((s) => s.content_json as PublicWritingTask)
              : [];

          return (
            <ExamWorkspace
              slug={exam.slug as string}
              title={exam.title as string}
              examType={
                (exam.exam_type as "academic" | "general_training") ?? "academic"
              }
              skill={skill}
              mode={mode}
              durationSeconds={totalDuration || 3600}
              readingPassages={readingPassages}
              listeningParts={listeningParts}
              listeningReviewSeconds={120}
              writingTasks={writingTasks}
            />
          );
        }
      }
    } catch {
      // Fall through to local seed fallback
    }
  }

  // 2. Local seed fallback
  const seedExam = loadSeedExamBySlug(slug);
  if (!seedExam) {
    notFound();
  }

  const readingPassages: PublicReadingPassage[] = (
    seedExam.reading?.passages ?? []
  ).map(({ answer_keys: _stripped, ...pub }) => pub);

  const listeningParts: PublicListeningPart[] = (
    seedExam.listening?.parts ?? []
  ).map(({ answer_keys: _stripped, transcript: _t, ...pub }) => pub);

  const writingTasks: PublicWritingTask[] = (
    seedExam.writing?.tasks ?? []
  ).map(({ grading_context: _stripped, ...pub }) => pub);

  const durationSeconds =
    skill === "reading"
      ? seedExam.reading?.duration_seconds ?? 3600
      : skill === "listening"
      ? seedExam.listening?.duration_seconds ?? 1800
      : seedExam.writing?.duration_seconds ?? 3600;

  return (
    <ExamWorkspace
      slug={seedExam.manifest.slug}
      title={seedExam.manifest.title}
      examType={seedExam.manifest.exam_type}
      skill={skill}
      mode={mode}
      durationSeconds={durationSeconds}
      readingPassages={readingPassages}
      listeningParts={listeningParts}
      listeningReviewSeconds={seedExam.listening?.review_seconds ?? 120}
      writingTasks={writingTasks}
    />
  );
}
