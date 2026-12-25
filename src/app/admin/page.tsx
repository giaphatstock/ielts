import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { AdminPortalClient } from "@/components/admin/AdminPortalClient";
import { loadSeedExams } from "@/lib/ielts/seed-loader";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  const syncedExams = loadSeedExams().map((e) => ({
    slug: e.manifest.slug,
    title: e.manifest.title,
    category: e.manifest.category,
    commit_sha: e.commit_sha,
    is_free_preview: e.manifest.is_free_preview,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <AdminPortalClient syncedExams={syncedExams} />
      </main>
      <Footer />
    </div>
  );
}
