import React from "react";
import { notFound } from "next/navigation";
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

  const seedExam = loadSeedExamBySlug(slug);
  if (!seedExam) {
    notFound();
  }

  const mode = rawMode === "full_test" ? "full_test" : "practice";

  // Strictly strip all answer_keys & grading_context before passing to Client Component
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
