import fs from "node:fs";
import path from "node:path";
import {
  ExamManifestSchema,
  ListeningFileSchema,
  ReadingFileSchema,
  SpeakingFileSchema,
  WritingFileSchema,
  type ExamManifest,
  type ListeningFile,
  type ReadingFile,
  type SpeakingFile,
  type WritingFile,
} from "@/lib/ielts/exam-schema";

export interface LoadedSeedExam {
  manifest: ExamManifest;
  reading?: ReadingFile;
  listening?: ListeningFile;
  writing?: WritingFile;
  speaking?: SpeakingFile;
  commit_sha: string;
}

const SEED_EXAMS_DIR = path.join(
  process.cwd(),
  "seed",
  "github-sample-repo",
  "exams"
);

function readJsonIfExists(filePath: string): unknown | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}

export function loadSeedExams(): LoadedSeedExam[] {
  if (!fs.existsSync(SEED_EXAMS_DIR)) return [];
  const entries = fs.readdirSync(SEED_EXAMS_DIR, { withFileTypes: true });
  const results: LoadedSeedExam[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const examDir = path.join(SEED_EXAMS_DIR, entry.name);
    const manifestRaw = readJsonIfExists(path.join(examDir, "manifest.json"));
    if (!manifestRaw) continue;

    const manifest = ExamManifestSchema.parse(manifestRaw);
    const readingRaw = readJsonIfExists(path.join(examDir, "reading.json"));
    const listeningRaw = readJsonIfExists(path.join(examDir, "listening.json"));
    const writingRaw = readJsonIfExists(path.join(examDir, "writing.json"));
    const speakingRaw = readJsonIfExists(path.join(examDir, "speaking.json"));

    results.push({
      manifest,
      reading: readingRaw ? ReadingFileSchema.parse(readingRaw) : undefined,
      listening: listeningRaw ? ListeningFileSchema.parse(listeningRaw) : undefined,
      writing: writingRaw ? WritingFileSchema.parse(writingRaw) : undefined,
      speaking: speakingRaw ? SpeakingFileSchema.parse(speakingRaw) : undefined,
      commit_sha: "seed-local-v1",
    });
  }

  return results;
}

export function loadSeedExamBySlug(slug: string): LoadedSeedExam | null {
  const all = loadSeedExams();
  return all.find((e) => e.manifest.slug === slug) ?? null;
}
