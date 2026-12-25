import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadSeedExamBySlug } from "@/lib/ielts/seed-loader";
import {
  SpeakingRoom,
  type PublicSpeakingData,
} from "@/components/speaking/SpeakingRoom";

export const dynamic = "force-dynamic";

export default async function SpeakingExamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // 1. Load live Speaking test directly from Supabase exam_sections
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const { data: exam } = await supabase
        .from("exams")
        .select("id, slug, title")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (exam?.id) {
        const { data: sec } = await supabase
          .from("exam_sections")
          .select("content_json")
          .eq("exam_id", exam.id)
          .eq("skill", "speaking")
          .eq("part_number", 1)
          .maybeSingle();

        if (sec?.content_json) {
          return (
            <SpeakingRoom
              slug={exam.slug as string}
              title={exam.title as string}
              speaking={sec.content_json as PublicSpeakingData}
            />
          );
        }
      }
    } catch {
      // Fallback to local seed
    }
  }

  // 2. Local seed fallback
  const seedExam = loadSeedExamBySlug(slug);
  if (!seedExam || !seedExam.speaking) {
    notFound();
  }

  const { grading_context: _stripped, ...publicSpeaking } = seedExam.speaking;

  return (
    <SpeakingRoom
      slug={seedExam.manifest.slug}
      title={seedExam.manifest.title}
      speaking={publicSpeaking as PublicSpeakingData}
    />
  );
}
