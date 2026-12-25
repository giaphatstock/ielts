import { z } from "zod";

// ============================================================================
// GREEN IELTS — Unified GitHub Exam Content & Synchronized Grading Zod Schema
// Supports all 12 official IELTS Computer-Delivered question types
// ============================================================================

export const QuestionTypeEnum = z.enum([
  "mcq_single",
  "mcq_multi",
  "tfng",
  "ynng",
  "fill_blank",
  "short_answer",
  "table_completion",
  "summary_completion_typed",
  "summary_completion_drag",
  "matching_headings",
  "matching_features",
  "diagram_map_labelling",
]);

export type QuestionType = z.infer<typeof QuestionTypeEnum>;

export const AnswerKeyEntrySchema = z.object({
  question_number: z.number().int().positive(),
  accepted: z.array(z.string().min(1)).min(1),
  max_words: z.number().int().positive().optional(),
  allow_optional_article: z.boolean().optional(),
  explanation: z.string().optional(),
  explanation_vi: z.string().optional(),
  evidence_quote: z.string().optional(),
});

export type AnswerKeyEntry = z.infer<typeof AnswerKeyEntrySchema>;

export const DiagramHotspotSchema = z.object({
  question_number: z.number().int().positive(),
  label: z.string(),
  x_percent: z.number().min(0).max(100),
  y_percent: z.number().min(0).max(100),
});

export const QuestionItemSchema = z.object({
  number: z.number().int().positive(),
  prompt: z.string(),
  options: z.array(z.string()).optional(),
  max_select: z.number().int().positive().optional(),
  paragraph_label: z.string().optional(),
});

export const QuestionGroupSchema = z.object({
  id: z.string().min(1),
  type: QuestionTypeEnum,
  instruction: z.string(),
  range: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  word_limit: z.number().int().positive().optional(),
  // For summary_completion_drag / matching_headings / matching_features
  word_bank: z.array(z.object({ id: z.string(), label: z.string() })).optional(),
  // For summary_completion_typed / summary_completion_drag: text with {{14}}, {{15}} placeholders
  template_text: z.string().optional(),
  // For table_completion: 2D array of cell strings with {{n}} placeholders
  table_headers: z.array(z.string()).optional(),
  table_rows: z.array(z.array(z.string())).optional(),
  // For diagram_map_labelling
  diagram_url: z.string().optional(),
  diagram_svg: z.string().optional(),
  hotspots: z.array(DiagramHotspotSchema).optional(),
  // Individual questions
  questions: z.array(QuestionItemSchema).default([]),
});

export type QuestionGroup = z.infer<typeof QuestionGroupSchema>;

// --- 1. manifest.json ---
export const ExamManifestSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(3),
  exam_type: z.enum(["academic", "general_training"]).default("academic"),
  category: z.enum(["full_mock", "practice_set", "forecast_2026"]).default("full_mock"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  is_free_preview: z.boolean().default(false),
  skills_available: z
    .array(z.enum(["listening", "reading", "writing", "speaking"]))
    .min(1),
  description_vi: z.string().optional(),
  description_en: z.string().optional(),
});

export type ExamManifest = z.infer<typeof ExamManifestSchema>;

// --- 2. reading.json ---
export const ReadingPassageSchema = z.object({
  part_number: z.number().int().min(1).max(3),
  title: z.string(),
  subtitle: z.string().optional(),
  duration_seconds: z.number().int().default(1200),
  paragraphs: z.array(
    z.object({
      label: z.string().optional(),
      text: z.string().min(10),
    })
  ),
  question_groups: z.array(QuestionGroupSchema).min(1),
  answer_keys: z.array(AnswerKeyEntrySchema).min(1),
});

export const ReadingFileSchema = z.object({
  duration_seconds: z.number().int().default(3600),
  passages: z.array(ReadingPassageSchema).min(1).max(3),
});

export type ReadingFile = z.infer<typeof ReadingFileSchema>;

// --- 3. listening.json ---
export const ListeningPartSchema = z.object({
  part_number: z.number().int().min(1).max(4),
  title: z.string(),
  context: z.string(),
  duration_seconds: z.number().int().default(450),
  audio_url: z.string().min(1),
  transcript: z.string().optional(),
  question_groups: z.array(QuestionGroupSchema).min(1),
  answer_keys: z.array(AnswerKeyEntrySchema).min(1),
});

export const ListeningFileSchema = z.object({
  duration_seconds: z.number().int().default(1800),
  review_seconds: z.number().int().default(120),
  parts: z.array(ListeningPartSchema).min(1).max(4),
});

export type ListeningFile = z.infer<typeof ListeningFileSchema>;

// --- 4. writing.json (Bundles student prompt + synchronized grading_context) ---
export const WritingTaskSchema = z.object({
  part_number: z.union([z.literal(1), z.literal(2)]),
  title: z.string(),
  min_words: z.number().int().positive(),
  recommended_minutes: z.number().int().positive(),
  prompt: z.string().min(20),
  visual_url: z.string().optional(),
  visual_caption: z.string().optional(),
  // Strictly isolated into exam_answer_keys on sync:
  grading_context: z.object({
    task_type: z.string(),
    key_data_or_arguments: z.array(z.string()).min(1),
    rubric_anchors: z.string(),
    sample_band_8_5: z.string(),
  }),
});

export const WritingFileSchema = z.object({
  duration_seconds: z.number().int().default(3600),
  tasks: z.array(WritingTaskSchema).min(1).max(2),
});

export type WritingFile = z.infer<typeof WritingFileSchema>;

// --- 5. speaking.json (Bundles Part 1-3 question tree + examiner script) ---
export const SpeakingFileSchema = z.object({
  duration_seconds: z.number().int().default(840),
  part1: z.object({
    topic: z.string(),
    questions: z.array(z.string()).min(3),
  }),
  part2: z.object({
    title: z.string(),
    cue_card_prompt: z.string(),
    bullet_points: z.array(z.string()).min(3),
    closing_line: z.string(),
    prep_seconds: z.number().int().default(60),
    speak_seconds: z.number().int().default(120),
  }),
  part3: z.object({
    topic: z.string(),
    questions: z.array(z.string()).min(3),
  }),
  // Strictly isolated into exam_answer_keys on sync:
  grading_context: z.object({
    examiner_follow_up_probes: z.array(z.string()).min(1),
    target_vocabulary: z.array(z.string()).min(1),
    rubric_anchors: z.string(),
    sample_band_8_5_outline: z.string(),
  }),
});

export type SpeakingFile = z.infer<typeof SpeakingFileSchema>;
