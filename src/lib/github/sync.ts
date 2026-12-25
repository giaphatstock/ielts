import { createAdminClient } from "@/lib/supabase/admin";
import {
  ExamManifestSchema,
  ListeningFileSchema,
  ReadingFileSchema,
  SpeakingFileSchema,
  WritingFileSchema,
} from "@/lib/ielts/exam-schema";

export interface GitHubSyncResult {
  syncedExams: string[];
  errors: { path: string; message: string }[];
  filesProcessed: number;
}

async function fetchGitHubJson<T>(
  repo: string,
  filePath: string,
  ref: string,
  token: string
): Promise<T | null> {
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.raw+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${filePath}`);
  }
  return (await res.json()) as T;
}

async function listExamSlugs(
  repo: string,
  ref: string,
  token: string
): Promise<string[]> {
  const url = `https://api.github.com/repos/${repo}/contents/exams?ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Unable to list exams/ directory (${res.status})`);
  }

  const entries = (await res.json()) as { name: string; type: string }[];
  return entries.filter((e) => e.type === "dir").map((e) => e.name);
}

/**
 * Synchronizes exam manifests, student-facing sections, and strictly isolated
 * answer_keys / grading_context from GitHub into Supabase under a single commit_sha.
 */
export async function syncExamsFromGitHub(params: {
  deliveryId: string;
  commitSha: string;
  pusher?: string;
  targetSlugs?: string[];
}): Promise<GitHubSyncResult> {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  const ref = params.commitSha || process.env.GITHUB_BRANCH || "main";

  if (!token || !repo) {
    throw new Error("Missing GITHUB_TOKEN or GITHUB_REPO environment variables");
  }

  const supabase = createAdminClient();
  const syncedExams: string[] = [];
  const errors: { path: string; message: string }[] = [];
  let filesProcessed = 0;

  await supabase.from("github_sync_logs").upsert(
    {
      delivery_id: params.deliveryId,
      commit_sha: ref,
      pusher: params.pusher ?? "manual",
      status: "processing",
    },
    { onConflict: "delivery_id" }
  );

  try {
    const slugs =
      params.targetSlugs && params.targetSlugs.length > 0
        ? params.targetSlugs
        : await listExamSlugs(repo, ref, token);

    for (const slug of slugs) {
      const basePath = `exams/${slug}`;
      try {
        const manifestRaw = await fetchGitHubJson(
          repo,
          `${basePath}/manifest.json`,
          ref,
          token
        );
        if (!manifestRaw) continue;

        const manifest = ExamManifestSchema.parse(manifestRaw);
        filesProcessed++;

        const { data: examRow, error: examErr } = await supabase
          .from("exams")
          .upsert(
            {
              slug: manifest.slug,
              title: manifest.title,
              source_path: basePath,
              commit_sha: ref,
              exam_type: manifest.exam_type,
              category: manifest.category,
              skills_available: manifest.skills_available,
              difficulty: manifest.difficulty,
              is_free_preview: manifest.is_free_preview,
              is_published: true,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "slug" }
          )
          .select("id")
          .single();

        if (examErr || !examRow) {
          throw new Error(examErr?.message ?? "Failed to upsert exam row");
        }

        const examId = examRow.id as string;

        // 1. Reading
        const readingRaw = await fetchGitHubJson(
          repo,
          `${basePath}/reading.json`,
          ref,
          token
        );
        if (readingRaw) {
          const reading = ReadingFileSchema.parse(readingRaw);
          filesProcessed++;
          for (const passage of reading.passages) {
            const { answer_keys, ...publicPassage } = passage;
            const { data: secRow, error: secErr } = await supabase
              .from("exam_sections")
              .upsert(
                {
                  exam_id: examId,
                  skill: "reading",
                  part_number: passage.part_number,
                  title: passage.title,
                  duration_seconds: passage.duration_seconds,
                  content_json: publicPassage,
                },
                { onConflict: "exam_id,skill,part_number" }
              )
              .select("id")
              .single();

            if (secErr || !secRow) throw new Error(secErr?.message ?? "Reading section upsert failed");

            await supabase.from("exam_answer_keys").upsert(
              {
                section_id: secRow.id,
                commit_sha: ref,
                answers_json: { answer_keys },
                updated_at: new Date().toISOString(),
              },
              { onConflict: "section_id" }
            );
          }
        }

        // 2. Listening
        const listeningRaw = await fetchGitHubJson(
          repo,
          `${basePath}/listening.json`,
          ref,
          token
        );
        if (listeningRaw) {
          const listening = ListeningFileSchema.parse(listeningRaw);
          filesProcessed++;
          for (const part of listening.parts) {
            const { answer_keys, transcript, ...publicPart } = part;
            const { data: secRow, error: secErr } = await supabase
              .from("exam_sections")
              .upsert(
                {
                  exam_id: examId,
                  skill: "listening",
                  part_number: part.part_number,
                  title: part.title,
                  duration_seconds: part.duration_seconds,
                  audio_url: part.audio_url,
                  content_json: publicPart,
                },
                { onConflict: "exam_id,skill,part_number" }
              )
              .select("id")
              .single();

            if (secErr || !secRow) throw new Error(secErr?.message ?? "Listening section upsert failed");

            await supabase.from("exam_answer_keys").upsert(
              {
                section_id: secRow.id,
                commit_sha: ref,
                answers_json: { answer_keys, transcript: transcript ?? null },
                updated_at: new Date().toISOString(),
              },
              { onConflict: "section_id" }
            );
          }
        }

        // 3. Writing (Split public prompt vs synchronized grading_context)
        const writingRaw = await fetchGitHubJson(
          repo,
          `${basePath}/writing.json`,
          ref,
          token
        );
        if (writingRaw) {
          const writing = WritingFileSchema.parse(writingRaw);
          filesProcessed++;
          for (const task of writing.tasks) {
            const { grading_context, ...publicTask } = task;
            const { data: secRow, error: secErr } = await supabase
              .from("exam_sections")
              .upsert(
                {
                  exam_id: examId,
                  skill: "writing",
                  part_number: task.part_number,
                  title: task.title,
                  duration_seconds: task.recommended_minutes * 60,
                  content_json: publicTask,
                },
                { onConflict: "exam_id,skill,part_number" }
              )
              .select("id")
              .single();

            if (secErr || !secRow) throw new Error(secErr?.message ?? "Writing section upsert failed");

            await supabase.from("exam_answer_keys").upsert(
              {
                section_id: secRow.id,
                commit_sha: ref,
                answers_json: { prompt: task.prompt, grading_context },
                updated_at: new Date().toISOString(),
              },
              { onConflict: "section_id" }
            );
          }
        }

        // 4. Speaking (Split public question tree vs synchronized grading_context)
        const speakingRaw = await fetchGitHubJson(
          repo,
          `${basePath}/speaking.json`,
          ref,
          token
        );
        if (speakingRaw) {
          const speaking = SpeakingFileSchema.parse(speakingRaw);
          filesProcessed++;
          const { grading_context, ...publicSpeaking } = speaking;
          const { data: secRow, error: secErr } = await supabase
            .from("exam_sections")
            .upsert(
              {
                exam_id: examId,
                skill: "speaking",
                part_number: 1,
                title: `Speaking — ${speaking.part2.title}`,
                duration_seconds: speaking.duration_seconds,
                content_json: publicSpeaking,
              },
              { onConflict: "exam_id,skill,part_number" }
            )
            .select("id")
            .single();

          if (secErr || !secRow) throw new Error(secErr?.message ?? "Speaking section upsert failed");

          await supabase.from("exam_answer_keys").upsert(
            {
              section_id: secRow.id,
              commit_sha: ref,
              answers_json: {
                part1: speaking.part1,
                part2: speaking.part2,
                part3: speaking.part3,
                grading_context,
              },
              updated_at: new Date().toISOString(),
            },
            { onConflict: "section_id" }
          );
        }

        syncedExams.push(manifest.slug);
      } catch (err) {
        errors.push({
          path: basePath,
          message: err instanceof Error ? err.message : "Unknown validation error",
        });
      }
    }

    await supabase
      .from("github_sync_logs")
      .update({
        files_modified: filesProcessed,
        status: errors.length > 0 ? "partial_error" : "success",
        error_details: errors.length > 0 ? errors : null,
      })
      .eq("delivery_id", params.deliveryId);

    return { syncedExams, errors, filesProcessed };
  } catch (err) {
    await supabase
      .from("github_sync_logs")
      .update({
        status: "failed",
        error_details: {
          message: err instanceof Error ? err.message : "Sync failed",
        },
      })
      .eq("delivery_id", params.deliveryId);
    throw err;
  }
}
