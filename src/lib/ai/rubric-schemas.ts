import { z } from "zod";

const BandScore = z.number().min(0).max(9);

export const WritingAnnotationSchema = z.object({
  original: z.string(),
  correction: z.string(),
  category: z.enum(["TR", "CC", "LR", "GRA"]),
  explanation_vi: z.string(),
  explanation_en: z.string().optional(),
});

export const WritingTaskEvaluationSchema = z.object({
  task_achievement_or_response: BandScore,
  coherence_and_cohesion: BandScore,
  lexical_resource: BandScore,
  grammatical_range_and_accuracy: BandScore,
  task_band: BandScore,
  summary_vi: z.string(),
  summary_en: z.string(),
  annotations: z.array(WritingAnnotationSchema).default([]),
  vocabulary_highlights: z.array(z.string()).default([]),
  upgraded_band_8_essay: z.string(),
});

export const WritingGradingOutputSchema = z.object({
  task1: WritingTaskEvaluationSchema.optional(),
  task2: WritingTaskEvaluationSchema.optional(),
  overall_writing_band: BandScore,
});

export type WritingGradingOutput = z.infer<typeof WritingGradingOutputSchema>;

export const SpeakingWordIssueSchema = z.object({
  word: z.string(),
  ipa_target: z.string().optional(),
  issue_type: z.enum(["pronunciation", "repetition", "grammar", "vocabulary"]),
  suggestion: z.string(),
  explanation_vi: z.string(),
});

export const SpeakingGradingOutputSchema = z.object({
  fluency_and_coherence: BandScore,
  lexical_resource: BandScore,
  grammatical_range_and_accuracy: BandScore,
  pronunciation: BandScore,
  overall_speaking_band: BandScore,
  acoustic_feedback_vi: z.string(),
  acoustic_feedback_en: z.string(),
  strengths_vi: z.array(z.string()).default([]),
  improvements_vi: z.array(z.string()).default([]),
  annotated_issues: z.array(SpeakingWordIssueSchema).default([]),
  upgraded_sample_response: z.string(),
});

export type SpeakingGradingOutput = z.infer<typeof SpeakingGradingOutputSchema>;

export const ExaminerTurnOutputSchema = z.object({
  examiner_reply: z.string(),
  is_follow_up: z.boolean().default(false),
});
