import { createAdminClient } from "@/lib/supabase/admin";
import type { QuestionGroup, QuestionType, AnswerKeyEntry } from "@/lib/ielts/exam-schema";

const REPO_RAW_BASE =
  "https://raw.githubusercontent.com/LuchoBazz/ielts-ai-dataset/main";

interface LuchoQuestion {
  question_order?: number;
  number?: number;
  text?: string;
  prompt?: string;
  options?: (string | { label?: string; text?: string; value?: string })[];
  answer?: string | string[];
  accepted_answers?: string[];
  explanation?: string;
}

interface LuchoQuestionGroup {
  id?: string;
  group_order?: number;
  question_type?: string;
  instructions?: string;
  questions?: LuchoQuestion[];
}

interface LuchoPassage {
  passage_number?: number;
  title?: string;
  content?: string;
  question_groups?: LuchoQuestionGroup[];
}

interface LuchoReadingJson {
  title?: string;
  test_type?: string;
  duration?: number;
  passages?: LuchoPassage[];
}

interface LuchoWritingJson {
  title?: string;
  tasks?: {
    task_number?: number;
    title?: string;
    prompt?: string;
    suggested_time?: string;
    sample_answer?: string;
  }[];
}

function mapQuestionType(rawType = ""): QuestionType {
  const t = rawType.toLowerCase();
  if (t.includes("true-false") || t.includes("tfng")) return "tfng";
  if (t.includes("yes-no") || t.includes("ynng")) return "ynng";
  if (t.includes("multiple") && t.includes("multi")) return "mcq_multi";
  if (t.includes("multiple") || t.includes("mcq")) return "mcq_single";
  if (t.includes("heading")) return "matching_headings";
  if (t.includes("feature") || t.includes("matching")) return "matching_features";
  if (t.includes("table")) return "table_completion";
  if (t.includes("summary")) return "summary_completion_typed";
  if (t.includes("short")) return "short_answer";
  return "fill_blank";
}

function normalizeOptions(
  opts?: (string | { label?: string; text?: string; value?: string })[]
): string[] | undefined {
  if (!Array.isArray(opts) || opts.length === 0) return undefined;
  return opts.map((o, idx) => {
    if (typeof o === "string") return o;
    const letter = o.label ?? String.fromCharCode(65 + idx);
    return `${letter}. ${o.text ?? o.value ?? ""}`.trim();
  });
}

function splitParagraphs(content: string): { label?: string; text: string }[] {
  const raw = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return raw.map((text, idx) => {
    const labelMatch = /^([A-Z])\.\s+([\s\S]+)$/.exec(text);
    if (labelMatch) {
      return { label: labelMatch[1], text: labelMatch[2]! };
    }
    return {
      label: idx < 12 ? String.fromCharCode(65 + idx) : undefined,
      text,
    };
  });
}

const COMMUNITY_READING_SOURCES: {
  slug: string;
  path: string;
  difficulty: "easy" | "medium" | "hard";
  category: "full_mock" | "practice_set" | "forecast_2026";
  writingPath?: string;
  writingImagePath?: string;
}[] = [
  {
    slug: "gh-academic-mock-001",
    path: "datasets/synthetic-official-mocks/reading/ielts-reading-academic-001.json",
    writingPath: "datasets/synthetic-official-mocks/writing/ielts-writing-academic-001.json",
    writingImagePath: "datasets/synthetic-official-mocks/writing/ielts-writing-academic-001.jpeg",
    difficulty: "medium",
    category: "full_mock",
  },
  {
    slug: "gh-practice-reading-01",
    path: "datasets/practice-drills/reading/01-ielts-practice-test.json",
    difficulty: "medium",
    category: "practice_set",
  },
  {
    slug: "gh-band-7-reading-001",
    path: "datasets/practice-drills/reading/ielts-reading-academic-band-7.0-test-001.json",
    difficulty: "medium",
    category: "practice_set",
  },
  {
    slug: "gh-band-8-reading-writing-001",
    path: "datasets/practice-drills/reading/ielts-reading-academic-band-8.0-test-001.json",
    writingPath: "datasets/practice-drills/writing/ielts-writing-academic-band-8.0-test-001.json",
    writingImagePath: "datasets/practice-drills/writing/ielts-writing-academic-band-8.0-test-001.jpeg",
    difficulty: "hard",
    category: "forecast_2026",
  },
  {
    slug: "gh-band-9-reading-001",
    path: "datasets/practice-drills/reading/ielts-reading-academic-band-9.0-test-001.json",
    difficulty: "hard",
    category: "forecast_2026",
  },
];

/**
 * Imports open-source CC-BY-4.0 IELTS tests from GitHub (LuchoBazz/ielts-ai-dataset)
 * into Supabase `exams`, `exam_sections`, and strictly isolated `exam_answer_keys`.
 */
export async function importCommunityGitHubExams(): Promise<{
  syncedExams: string[];
  errors: { slug: string; message: string }[];
}> {
  const admin = createAdminClient();
  const syncedExams: string[] = [];
  const errors: { slug: string; message: string }[] = [];

  for (const src of COMMUNITY_READING_SOURCES) {
    try {
      const rdRes = await fetch(`${REPO_RAW_BASE}/${src.path}`, {
        cache: "no-store",
      });
      if (!rdRes.ok) throw new Error(`HTTP ${rdRes.status} fetching ${src.path}`);
      const rd = (await rdRes.json()) as LuchoReadingJson;

      let wr: LuchoWritingJson | null = null;
      if (src.writingPath) {
        const wrRes = await fetch(`${REPO_RAW_BASE}/${src.writingPath}`, {
          cache: "no-store",
        });
        if (wrRes.ok) wr = (await wrRes.json()) as LuchoWritingJson;
      }

      const skills: string[] = ["reading"];
      if (wr?.tasks && wr.tasks.length > 0) skills.push("writing");

      const { data: examRow, error: examErr } = await admin
        .from("exams")
        .upsert(
          {
            slug: src.slug,
            title: rd.title || `GitHub IELTS Academic — ${src.slug}`,
            source_path: `LuchoBazz/ielts-ai-dataset/${src.path}`,
            commit_sha: "github-cc-by-4",
            exam_type: "academic",
            category: src.category,
            skills_available: skills,
            difficulty: src.difficulty,
            is_free_preview: true,
            is_published: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "slug" }
        )
        .select("id")
        .single();

      if (examErr || !examRow) {
        throw new Error(examErr?.message ?? "Failed to upsert exam");
      }

      const examId = examRow.id as string;
      let globalQCounter = 1;

      for (let pIdx = 0; pIdx < (rd.passages ?? []).length; pIdx++) {
        const passage = rd.passages![pIdx]!;
        const partNumber = passage.passage_number ?? pIdx + 1;
        const groups: QuestionGroup[] = [];
        const answerKeys: AnswerKeyEntry[] = [];

        for (let gIdx = 0; gIdx < (passage.question_groups ?? []).length; gIdx++) {
          const g = passage.question_groups![gIdx]!;
          const qType = mapQuestionType(g.question_type);
          const mappedQuestions = (g.questions ?? []).map((q) => {
            const qNum = q.question_order ?? q.number ?? globalQCounter++;
            if (qNum >= globalQCounter) globalQCounter = qNum + 1;

            const rawAccepted = Array.isArray(q.accepted_answers)
              ? q.accepted_answers
              : Array.isArray(q.answer)
              ? q.answer
              : q.answer
              ? [String(q.answer)]
              : ["N/A"];

            answerKeys.push({
              question_number: qNum,
              accepted: rawAccepted.map((a) => String(a).trim()).filter(Boolean),
              explanation: q.explanation,
            });

            return {
              number: qNum,
              prompt: q.text ?? q.prompt ?? `Question ${qNum}`,
              options: normalizeOptions(q.options),
            };
          });

          if (mappedQuestions.length === 0) continue;

          const nums = mappedQuestions.map((q) => q.number);
          const normalizedType: QuestionType =
            qType === "matching_headings" || qType === "matching_features"
              ? "short_answer"
              : qType === "table_completion" || qType === "summary_completion_typed"
              ? "fill_blank"
              : qType;

          groups.push({
            id: g.id ?? `${src.slug}-p${partNumber}-g${gIdx + 1}`,
            type: normalizedType,
            instruction:
              g.instructions ?? "Answer the following questions based on the passage.",
            range: [Math.min(...nums), Math.max(...nums)],
            questions: mappedQuestions,
          });
        }

        const { data: secRow, error: secErr } = await admin
          .from("exam_sections")
          .upsert(
            {
              exam_id: examId,
              skill: "reading",
              part_number: partNumber,
              title: passage.title ?? `Passage ${partNumber}`,
              duration_seconds: 1200,
              content_json: {
                part_number: partNumber,
                title: passage.title ?? `Passage ${partNumber}`,
                duration_seconds: 1200,
                paragraphs: splitParagraphs(passage.content ?? ""),
                question_groups: groups,
              },
            },
            { onConflict: "exam_id,skill,part_number" }
          )
          .select("id")
          .single();

        if (secErr || !secRow) throw new Error(secErr?.message ?? "Section upsert failed");

        await admin.from("exam_answer_keys").upsert(
          {
            section_id: secRow.id,
            commit_sha: "github-cc-by-4",
            answers_json: { answer_keys: answerKeys },
            updated_at: new Date().toISOString(),
          },
          { onConflict: "section_id" }
        );
      }

      // Import Writing tasks (with real Task 1 JPEG chart image from GitHub!)
      if (wr?.tasks) {
        for (const task of wr.tasks) {
          const partNum = task.task_number === 2 ? 2 : 1;
          const visualUrl =
            partNum === 1 && src.writingImagePath
              ? `${REPO_RAW_BASE}/${src.writingImagePath}`
              : undefined;

          const { data: secRow } = await admin
            .from("exam_sections")
            .upsert(
              {
                exam_id: examId,
                skill: "writing",
                part_number: partNum,
                title: task.title ?? `Writing Task ${partNum}`,
                duration_seconds: partNum === 1 ? 1200 : 2400,
                content_json: {
                  part_number: partNum,
                  title: task.title ?? `Writing Task ${partNum}`,
                  min_words: partNum === 1 ? 150 : 250,
                  recommended_minutes: partNum === 1 ? 20 : 40,
                  prompt: task.prompt ?? "",
                  visual_url: visualUrl,
                },
              },
              { onConflict: "exam_id,skill,part_number" }
            )
            .select("id")
            .single();

          if (secRow?.id) {
            await admin.from("exam_answer_keys").upsert(
              {
                section_id: secRow.id,
                commit_sha: "github-cc-by-4",
                answers_json: {
                  prompt: task.prompt ?? "",
                  grading_context: {
                    task_type: `Academic Writing Task ${partNum}`,
                    key_data_or_arguments: ["Evaluate strictly against official IELTS band descriptors."],
                    rubric_anchors: "Official 4-criteria IELTS Writing rubric.",
                    sample_band_8_5: task.sample_answer ?? "",
                  },
                },
                updated_at: new Date().toISOString(),
              },
              { onConflict: "section_id" }
            );
          }
        }
      }

      syncedExams.push(src.slug);
    } catch (err) {
      errors.push({
        slug: src.slug,
        message: err instanceof Error ? err.message : "Import failed",
      });
    }
  }

  return { syncedExams, errors };
}
