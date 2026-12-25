import React from "react";
import { notFound } from "next/navigation";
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
  const seedExam = loadSeedExamBySlug(slug);

  if (!seedExam || !seedExam.speaking) {
    notFound();
  }

  // Strictly strip grading_context before sending to client
  const { grading_context: _stripped, ...publicSpeaking } = seedExam.speaking;

  return (
    <SpeakingRoom
      slug={seedExam.manifest.slug}
      title={seedExam.manifest.title}
      speaking={publicSpeaking as PublicSpeakingData}
    />
  );
}
