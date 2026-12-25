import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  ExamLibraryClient,
  type ExamLibraryItem,
} from "@/components/exams/ExamLibraryClient";
import { loadSeedExams } from "@/lib/ielts/seed-loader";
import { createClient } from "@/lib/supabase/server";
import type { ExamSkill } from "@/types/database";

export const dynamic = "force-dynamic";

async function getPublishedExams(): Promise<ExamLibraryItem[]> {
  // 1. Try Supabase first if configured
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("exams")
        .select("*")
        .eq("is_published", true)
        .order("updated_at", { ascending: false });

      if (data && data.length > 0) {
        return data.map((row) => ({
          slug: row.slug as string,
          title: row.title as string,
          exam_type: row.exam_type as "academic" | "general_training",
          category: row.category as "full_mock" | "practice_set" | "forecast_2026",
          difficulty: row.difficulty as "easy" | "medium" | "hard",
          is_free_preview: Boolean(row.is_free_preview),
          skills_available: (row.skills_available ?? []) as ExamSkill[],
          commit_sha: (row.commit_sha as string) ?? "synced",
        }));
      }
    } catch {
      // Fallback to local seed exams
    }
  }

  // 2. Local seed fallback (works immediately out of the box)
  return loadSeedExams().map((e) => ({
    slug: e.manifest.slug,
    title: e.manifest.title,
    exam_type: e.manifest.exam_type,
    category: e.manifest.category,
    difficulty: e.manifest.difficulty,
    is_free_preview: e.manifest.is_free_preview,
    skills_available: e.manifest.skills_available,
    description_vi: e.manifest.description_vi,
    description_en: e.manifest.description_en,
    commit_sha: e.commit_sha,
  }));
}

export default async function ExamsPage() {
  const exams = await getPublishedExams();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <ExamLibraryClient exams={exams} />
      </main>
      <Footer />
    </div>
  );
}
