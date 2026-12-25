import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ClassroomClient } from "@/components/classroom/ClassroomClient";
import { loadSeedExams } from "@/lib/ielts/seed-loader";

export const dynamic = "force-dynamic";

export default function ClassroomPage() {
  const availableExams = loadSeedExams().map((e) => ({
    slug: e.manifest.slug,
    title: e.manifest.title,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <ClassroomClient availableExams={availableExams} />
      </main>
      <Footer />
    </div>
  );
}
