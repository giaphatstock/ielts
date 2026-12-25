import type { AnswerKeyEntry } from "@/lib/ielts/exam-schema";

// ============================================================================
// GREEN IELTS — Forgiving IELTS Objective Grader, Word Counter & Band Converter
// Implements official IDP/British Council band conversion & rounding rules
// ============================================================================

const UK_US_EQUIVALENTS: Record<string, string> = {
  colour: "color",
  colours: "colors",
  centre: "center",
  centres: "centers",
  metre: "meter",
  metres: "meters",
  kilometre: "kilometer",
  kilometres: "kilometers",
  programme: "program",
  programmes: "programs",
  fibre: "fiber",
  fibres: "fibers",
  tyre: "tire",
  tyres: "tires",
  behaviour: "behavior",
  favour: "favor",
  labour: "labor",
  neighbour: "neighbor",
  neighbours: "neighbors",
  analyse: "analyze",
  analysed: "analyzed",
  organise: "organize",
  organised: "organized",
  organisation: "organization",
  realise: "realize",
  recognise: "recognize",
  travelling: "traveling",
  travelled: "traveled",
  cancelled: "canceled",
  defence: "defense",
  licence: "license",
  verandah: "veranda",
  verandahs: "verandas",
  grey: "gray",
  theatre: "theater",
  catalogue: "catalog",
  dialogue: "dialog",
};

/**
 * IELTS-accurate word counter:
 * - Hyphenated compounds ("well-known") = 1 word
 * - Formatted numbers ("2,500", "3.4%", "$45") = 1 word
 * - Contractions ("don't", "it's") = 1 word
 */
export function countIeltsWords(text: string): number {
  const cleaned = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim();

  if (!cleaned) return 0;

  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ""))
    .filter((t) => t.length > 0);

  return tokens.length;
}

function normalizeAnswerString(raw: string): string {
  const step1 = raw
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .trim()
    // Strip trailing punctuation only (preserve internal dots/slashes like "km/h" or "3.4")
    .replace(/[.,!?;:]+$/g, "")
    .replace(/\s+/g, " ");

  // Normalize UK -> US spelling word-by-word
  return step1
    .split(" ")
    .map((word) => UK_US_EQUIVALENTS[word] ?? word)
    .join(" ");
}

function stripLeadingArticle(normalized: string): string {
  return normalized.replace(/^(a|an|the)\s+/, "");
}

/**
 * Expands an accepted answer string containing spaced slashes ("verandas / verandahs")
 * while preserving unspaced slashes like "km/h" or "24/7".
 */
function expandAcceptedVariants(accepted: string[]): string[] {
  const out: string[] = [];
  for (const item of accepted) {
    if (item.includes(" / ")) {
      for (const part of item.split(" / ")) {
        if (part.trim()) out.push(part.trim());
      }
    } else {
      out.push(item);
    }
  }
  return out;
}

export interface GradedQuestionResult {
  question_number: number;
  user_answer: string;
  accepted: string[];
  is_correct: boolean;
  reason?: "exceeded_word_limit" | "empty";
  explanation?: string;
  explanation_vi?: string;
  evidence_quote?: string;
}

export function gradeObjectiveQuestion(
  userRaw: string | string[] | undefined,
  key: AnswerKeyEntry
): GradedQuestionResult {
  const userText = Array.isArray(userRaw)
    ? userRaw.join(", ")
    : (userRaw ?? "").trim();

  if (!userText) {
    return {
      question_number: key.question_number,
      user_answer: "",
      accepted: key.accepted,
      is_correct: false,
      reason: "empty",
      explanation: key.explanation,
      explanation_vi: key.explanation_vi,
      evidence_quote: key.evidence_quote,
    };
  }

  // Enforce max_words if specified
  if (key.max_words && countIeltsWords(userText) > key.max_words) {
    return {
      question_number: key.question_number,
      user_answer: userText,
      accepted: key.accepted,
      is_correct: false,
      reason: "exceeded_word_limit",
      explanation: key.explanation,
      explanation_vi: key.explanation_vi,
      evidence_quote: key.evidence_quote,
    };
  }

  const normalizedUser = normalizeAnswerString(userText);
  const expanded = expandAcceptedVariants(key.accepted);

  const isCorrect = expanded.some((acc) => {
    const normAcc = normalizeAnswerString(acc);
    if (normalizedUser === normAcc) return true;
    if (key.allow_optional_article) {
      if (stripLeadingArticle(normalizedUser) === stripLeadingArticle(normAcc)) {
        return true;
      }
    }
    return false;
  });

  return {
    question_number: key.question_number,
    user_answer: userText,
    accepted: key.accepted,
    is_correct: isCorrect,
    explanation: key.explanation,
    explanation_vi: key.explanation_vi,
    evidence_quote: key.evidence_quote,
  };
}

/**
 * Official IELTS Band Rounding:
 * - .25 -> .5 | .75 -> next whole | .125 / .625 -> round down
 * Equivalent mathematically to Math.round(score * 2) / 2 with exact 0.25/0.75 up
 */
export function roundIeltsBand(rawAverage: number): number {
  const clamped = Math.max(0, Math.min(9, rawAverage));
  const whole = Math.floor(clamped);
  const frac = clamped - whole;

  if (frac < 0.25) return whole;
  if (frac < 0.75) return whole + 0.5;
  return Math.min(9, whole + 1);
}

/**
 * Official Writing Weighted Band: (Task 1 + 2 * Task 2) / 3
 */
export function calculateWritingBand(task1Band: number, task2Band: number): number {
  return roundIeltsBand((task1Band + 2 * task2Band) / 3);
}

/**
 * Official Overall Band from 4 skills
 */
export function calculateOverallBand(scores: number[]): number {
  if (scores.length === 0) return 0;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return roundIeltsBand(avg);
}

/**
 * Official IDP/BC Raw Score (out of 40) to Band Score lookup tables.
 * Scales proportionally when grading practice subsets with fewer than 40 questions.
 */
export function rawScoreToBand(
  correct: number,
  totalQuestions: number,
  variant: "listening" | "academic_reading" | "gt_reading"
): number {
  if (totalQuestions <= 0 || correct <= 0) return 0;
  const scaledOutOf40 = Math.round((correct / totalQuestions) * 40);

  if (variant === "listening") {
    if (scaledOutOf40 >= 39) return 9.0;
    if (scaledOutOf40 >= 37) return 8.5;
    if (scaledOutOf40 >= 35) return 8.0;
    if (scaledOutOf40 >= 32) return 7.5;
    if (scaledOutOf40 >= 30) return 7.0;
    if (scaledOutOf40 >= 26) return 6.5;
    if (scaledOutOf40 >= 23) return 6.0;
    if (scaledOutOf40 >= 18) return 5.5;
    if (scaledOutOf40 >= 16) return 5.0;
    if (scaledOutOf40 >= 13) return 4.5;
    if (scaledOutOf40 >= 10) return 4.0;
    if (scaledOutOf40 >= 8) return 3.5;
    if (scaledOutOf40 >= 6) return 3.0;
    return 2.5;
  }

  if (variant === "academic_reading") {
    if (scaledOutOf40 >= 39) return 9.0;
    if (scaledOutOf40 >= 37) return 8.5;
    if (scaledOutOf40 >= 35) return 8.0;
    if (scaledOutOf40 >= 33) return 7.5;
    if (scaledOutOf40 >= 30) return 7.0;
    if (scaledOutOf40 >= 27) return 6.5;
    if (scaledOutOf40 >= 23) return 6.0;
    if (scaledOutOf40 >= 19) return 5.5;
    if (scaledOutOf40 >= 15) return 5.0;
    if (scaledOutOf40 >= 13) return 4.5;
    if (scaledOutOf40 >= 10) return 4.0;
    if (scaledOutOf40 >= 8) return 3.5;
    if (scaledOutOf40 >= 6) return 3.0;
    return 2.5;
  }

  // General Training Reading
  if (scaledOutOf40 >= 40) return 9.0;
  if (scaledOutOf40 >= 39) return 8.5;
  if (scaledOutOf40 >= 37) return 8.0;
  if (scaledOutOf40 >= 36) return 7.5;
  if (scaledOutOf40 >= 34) return 7.0;
  if (scaledOutOf40 >= 32) return 6.5;
  if (scaledOutOf40 >= 30) return 6.0;
  if (scaledOutOf40 >= 27) return 5.5;
  if (scaledOutOf40 >= 23) return 5.0;
  if (scaledOutOf40 >= 19) return 4.5;
  if (scaledOutOf40 >= 15) return 4.0;
  if (scaledOutOf40 >= 12) return 3.5;
  if (scaledOutOf40 >= 9) return 3.0;
  return 2.5;
}
