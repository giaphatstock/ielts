"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Volume2,
  ShieldAlert,
  Maximize2,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Send,
  Headphones,
  Loader2,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { useExamSessionStore } from "@/store/exam-session";
import { useExamProctor } from "@/hooks/useExamProctor";
import { AccessibilityPopover } from "@/components/exam/AccessibilityPopover";
import { TokenizedPassage } from "@/components/exam/TokenizedPassage";
import { QuestionRenderer } from "@/components/exam/QuestionRenderer";
import { countIeltsWords, type GradedQuestionResult } from "@/lib/ielts/grader";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";
import type { QuestionGroup } from "@/lib/ielts/exam-schema";

export interface PublicReadingPassage {
  part_number: number;
  title: string;
  subtitle?: string;
  duration_seconds: number;
  paragraphs: { label?: string; text: string }[];
  question_groups: QuestionGroup[];
}

export interface PublicListeningPart {
  part_number: number;
  title: string;
  context: string;
  duration_seconds: number;
  audio_url: string;
  question_groups: QuestionGroup[];
}

export interface PublicWritingTask {
  part_number: 1 | 2;
  title: string;
  min_words: number;
  recommended_minutes: number;
  prompt: string;
  visual_url?: string;
  visual_caption?: string;
}

interface ExamWorkspaceProps {
  slug: string;
  title: string;
  examType: "academic" | "general_training";
  skill: "reading" | "listening" | "writing";
  mode: "practice" | "full_test";
  durationSeconds: number;
  readingPassages?: PublicReadingPassage[];
  listeningParts?: PublicListeningPart[];
  listeningReviewSeconds?: number;
  writingTasks?: PublicWritingTask[];
}

interface ObjectiveGradeResponse {
  correct: number;
  total: number;
  band: number;
  breakdown: GradedQuestionResult[];
}

export function ExamWorkspace({
  slug,
  title,
  examType,
  skill,
  mode,
  durationSeconds,
  readingPassages = [],
  listeningParts = [],
  listeningReviewSeconds = 120,
  writingTasks = [],
}: ExamWorkspaceProps) {
  const { locale } = useLanguage();
  const sessionKey = `${slug}:${skill}`;
  const attemptIdRef = useRef(`local-${slug}-${skill}-${Date.now()}`);

  const {
    fontSize,
    drafts,
    setAnswer,
    toggleMultiAnswer,
    toggleFlag,
    addHighlight,
    removeHighlight,
    setWritingText,
  } = useExamSessionStore();

  const draft = drafts[sessionKey] ?? {
    answers: {},
    multiAnswers: {},
    flagged: [],
    highlights: [],
    writingTask1: "",
    writingTask2: "",
    updatedAt: 0,
  };

  const [activePartIdx, setActivePartIdx] = useState(0);
  const [splitPercent, setSplitPercent] = useState(50);
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const [submitting, setSubmitting] = useState(false);
  const [objectiveResult, setObjectiveResult] =
    useState<ObjectiveGradeResponse | null>(null);
  const [writingAiResult, setWritingAiResult] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [writingError, setWritingError] = useState<string | null>(null);

  // Listening Audio Preflight & One-Play state
  const [audioPreflightDone, setAudioPreflightDone] = useState(
    skill !== "listening"
  );
  const [preflightChecking, setPreflightChecking] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.85);
  const [listeningReviewCountdown, setListeningReviewCountdown] = useState<
    number | null
  >(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Track internal clipboard for Writing to allow internal cut/copy/paste while blocking external paste in Full Test
  const internalClipboardRef = useRef<string>("");

  const isFullTest = mode === "full_test";

  const handleSubmit = useCallback(
    async (isViolationAutoSubmit = false) => {
      if (submitting || objectiveResult || writingAiResult) return;
      setSubmitting(true);
      setWritingError(null);

      try {
        if (skill === "reading" || skill === "listening") {
          const payloadAnswers: Record<string, string | string[]> = {};
          for (const [k, v] of Object.entries(draft.answers)) {
            payloadAnswers[k] = v;
          }
          for (const [k, arr] of Object.entries(draft.multiAnswers)) {
            if (arr.length > 0) payloadAnswers[k] = arr;
          }

          const res = await fetch(
            `/api/attempts/${encodeURIComponent(attemptIdRef.current)}/grade-objective`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                exam_slug: slug,
                skill,
                exam_type: examType,
                answers: payloadAnswers,
                auto_submitted_violation: isViolationAutoSubmit,
              }),
            }
          );
          const data = (await res.json()) as ObjectiveGradeResponse;
          if (res.ok) {
            setObjectiveResult(data);
          }
        } else if (skill === "writing") {
          const res = await fetch("/api/grading/writing", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              attempt_id: attemptIdRef.current,
              exam_slug: slug,
              task1_essay: draft.writingTask1,
              task2_essay: draft.writingTask2,
            }),
          });
          const rawText = await res.text();
          let data: Record<string, unknown> = {};
          try {
            data = JSON.parse(rawText);
          } catch {
            setWritingError(
              locale === "vi"
                ? `Máy chủ chấm AI phản hồi chậm (${res.status}). Vui lòng bấm Chấm AI lại lần nữa.`
                : `AI grading server timed out (${res.status}). Please retry.`
            );
            return;
          }
          if (!res.ok) {
            setWritingError(
              (data.error as string | undefined) ?? "AI Writing grading failed"
            );
          } else {
            setWritingAiResult(data);
          }
        }
      } catch (err) {
        setWritingError(
          err instanceof Error ? err.message : "Submission failed"
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      draft.answers,
      draft.multiAnswers,
      draft.writingTask1,
      draft.writingTask2,
      examType,
      objectiveResult,
      skill,
      slug,
      submitting,
      writingAiResult,
    ]
  );

  const proctor = useExamProctor({
    enabled: isFullTest && !objectiveResult && !writingAiResult,
    attemptId: attemptIdRef.current,
    onAutoSubmitViolation: () => {
      void handleSubmit(true);
    },
  });

  // Main countdown timer
  useEffect(() => {
    if (objectiveResult || writingAiResult) return;
    if (isFullTest && !proctor.hasStartedFullscreen) return;
    if (skill === "listening" && !audioPreflightDone) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmit(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    audioPreflightDone,
    handleSubmit,
    isFullTest,
    objectiveResult,
    proctor.hasStartedFullscreen,
    skill,
    writingAiResult,
  ]);

  // Listening 2-minute Review Countdown after final audio ends
  useEffect(() => {
    if (listeningReviewCountdown === null || objectiveResult) return;
    if (listeningReviewCountdown <= 0) {
      void handleSubmit(false);
      return;
    }
    const id = setTimeout(() => {
      setListeningReviewCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => clearTimeout(id);
  }, [listeningReviewCountdown, objectiveResult, handleSubmit]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = audioVolume;
    }
  }, [audioVolume]);

  // Gather all question numbers for the bottom navigator pill bar
  const allQuestionNumbers = useMemo(() => {
    const nums: number[] = [];
    const groups =
      skill === "reading"
        ? readingPassages.flatMap((p) => p.question_groups)
        : skill === "listening"
        ? listeningParts.flatMap((p) => p.question_groups)
        : [];
    for (const g of groups) {
      for (let n = g.range[0]; n <= g.range[1]; n++) {
        if (!nums.includes(n)) nums.push(n);
      }
    }
    return nums.sort((a, b) => a - b);
  }, [listeningParts, readingPassages, skill]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const timerWarning = secondsLeft <= 600 && secondsLeft > 0;
  const timerCritical = secondsLeft <= 300 && secondsLeft > 0;

  const handleAudioPreflight = async () => {
    setPreflightChecking(true);
    try {
      await Promise.all(
        listeningParts.map(
          (p) =>
            new Promise<void>((resolve) => {
              const audio = new Audio();
              audio.preload = "metadata";
              audio.src = p.audio_url;
              audio.onloadedmetadata = () => resolve();
              audio.onerror = () => resolve();
              setTimeout(resolve, 1800);
            })
        )
      );
      setAudioPreflightDone(true);
    } finally {
      setPreflightChecking(false);
    }
  };

  const handleSplitDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startPercent = splitPercent;
    const width = window.innerWidth;

    const onMove = (moveEvent: MouseEvent) => {
      const deltaPercent = ((moveEvent.clientX - startX) / width) * 100;
      setSplitPercent(Math.max(30, Math.min(70, startPercent + deltaPercent)));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const activeWritingTask = writingTasks[activePartIdx];
  const activeWritingText =
    activeWritingTask?.part_number === 1
      ? draft.writingTask1
      : draft.writingTask2;
  const activeWordCount = countIeltsWords(activeWritingText);

  const evidenceQuotes = useMemo(() => {
    if (!objectiveResult) return [];
    return objectiveResult.breakdown
      .map((b) => b.evidence_quote)
      .filter((q): q is string => Boolean(q));
  }, [objectiveResult]);

  // 1. Full Test Entry Gate Modal (3-Strike Policy)
  if (isFullTest && !proctor.hasStartedFullscreen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-lg rounded-2xl border border-border-subtle bg-surface p-8 shadow-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-ink">
            {locale === "vi"
              ? "Quy định Phòng thi Full Test (Chống gian lận 3-Strike)"
              : "Full Test Room Rules (3-Strike Proctoring)"}
          </h1>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
            <li>
              •{" "}
              {locale === "vi"
                ? "Bài thi bắt buộc chạy ở chế độ Toàn màn hình (Fullscreen)."
                : "Exam must remain in Fullscreen mode throughout."}
            </li>
            <li>
              •{" "}
              {locale === "vi"
                ? "Chuyển tab, thoát toàn màn hình hoặc rời cửa sổ quá 2.5 giây sẽ bị ghi nhận 1 lần vi phạm."
                : "Switching tabs, exiting fullscreen, or losing focus (>2.5s) triggers a strike."}
            </li>
            <li>
              •{" "}
              {locale === "vi"
                ? "Vi phạm lần thứ 3/3 hệ thống sẽ tự động khóa và nộp bài ngay lập tức."
                : "On Strike 3/3, the exam locks and auto-submits immediately."}
            </li>
          </ul>
          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void proctor.enterFullscreen()}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" />
              {locale === "vi"
                ? "Vào Toàn màn hình & Bắt đầu thi"
                : "Enter Fullscreen & Start Exam"}
            </button>
            <Link
              href="/exams"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border-subtle bg-canvas px-4 text-sm font-medium text-ink"
            >
              {locale === "vi" ? "Quay lại" : "Back"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. Listening Audio Preflight Screen
  if (skill === "listening" && !audioPreflightDone) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-lg rounded-2xl border border-border-subtle bg-surface p-8 shadow-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Headphones className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-ink">
            {locale === "vi"
              ? "Kiểm tra Âm thanh trước khi thi Listening"
              : "Listening Audio Preflight Check"}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {isFullTest
              ? locale === "vi"
                ? "Ở chế độ Full Test, âm thanh chỉ phát liên tục 1 lần duy nhất (không tua/tạm dừng), sau đó bạn có 2 phút để kiểm tra đáp án."
                : "In Full Test mode, audio plays once continuously across all parts, followed by a 2-minute review countdown."
              : locale === "vi"
              ? "Hệ thống sẽ tải sẵn toàn bộ các track âm thanh để đảm bảo không gián đoạn khi làm bài."
              : "We will pre-buffer all audio tracks to ensure uninterrupted playback."}
          </p>
          <button
            type="button"
            onClick={handleAudioPreflight}
            disabled={preflightChecking}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            {preflightChecking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            {preflightChecking
              ? locale === "vi"
                ? "Đang kiểm tra các track audio..."
                : "Buffering audio tracks..."
              : locale === "vi"
              ? "Xác nhận Âm thanh & Bắt đầu Listening"
              : "Verify Audio & Start Listening Test"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas">
      {/* 3-Strike Warning Overlay */}
      {proctor.showWarningOverlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs px-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-danger bg-canvas p-7 text-center shadow-2xl">
            <ShieldAlert className="mx-auto h-12 w-12 text-danger" />
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              {proctor.strikes >= 3
                ? locale === "vi"
                  ? "Bài thi đã tự động nộp do rời màn hình 3 lần"
                  : "Exam Auto-Submitted After 3 Violations"
                : locale === "vi"
                ? `Cảnh báo vi phạm lần ${proctor.strikes}/3`
                : `Proctoring Warning — Strike ${proctor.strikes}/3`}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              {proctor.strikes >= 3
                ? locale === "vi"
                  ? "Hệ thống đã khóa bài làm và ghi nhận lịch sử vi phạm lên máy chủ."
                  : "Inputs have been locked and the incident has been recorded."
                : locale === "vi"
                ? "Vui lòng không thoát toàn màn hình hoặc chuyển sang cửa sổ khác trong khi làm bài."
                : "Do not exit fullscreen or switch tabs during Full Test mode."}
            </p>
            {proctor.strikes < 3 && (
              <button
                type="button"
                onClick={() => void proctor.dismissWarningAndResume()}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
                {locale === "vi"
                  ? "Quay lại chế độ Toàn màn hình"
                  : "Return to Fullscreen"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Exam Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-surface px-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/exams"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink-muted hover:text-ink"
            title="Back to Exam Library"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-ink">
              {title}
            </p>
            <p className="font-mono text-[11px] uppercase text-ink-subtle">
              {skill} · {isFullTest ? "Full Test (3-Strike)" : "Practice Mode"}
            </p>
          </div>
        </div>

        {/* Center Timer */}
        <div
          className={cn(
            "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-bold",
            timerCritical
              ? "animate-pulse border-danger bg-danger/10 text-danger"
              : timerWarning
              ? "border-warning bg-warning/10 text-warning"
              : "border-border-subtle bg-canvas text-ink"
          )}
        >
          <Clock className="h-4 w-4 text-brand" />
          <span>
            {listeningReviewCountdown !== null
              ? `REVIEW ${formatTimer(listeningReviewCountdown)}`
              : formatTimer(secondsLeft)}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {skill === "listening" && (
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-border-subtle bg-canvas px-2.5 py-1">
              <Volume2 className="h-3.5 w-3.5 text-brand" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioVolume}
                onChange={(e) => setAudioVolume(Number(e.target.value))}
                className="w-16 accent-brand"
                aria-label="Volume"
              />
            </div>
          )}

          <AccessibilityPopover />

          <button
            type="button"
            disabled={submitting || Boolean(objectiveResult)}
            onClick={() => void handleSubmit(false)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {skill === "writing"
                ? locale === "vi"
                  ? "Chấm AI"
                  : "AI Grade"
                : locale === "vi"
                ? "Nộp bài"
                : "Submit"}
            </span>
          </button>
        </div>
      </header>

      {/* Listening Audio Player Bar */}
      {skill === "listening" && listeningParts[activePartIdx] && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-brand-soft/40 px-4 py-2">
          <div className="flex items-center gap-2 text-xs text-ink">
            <Headphones className="h-4 w-4 text-brand" />
            <span className="font-semibold">
              Part {listeningParts[activePartIdx]!.part_number}:{" "}
              {listeningParts[activePartIdx]!.title}
            </span>
          </div>
          <audio
            ref={audioRef}
            key={listeningParts[activePartIdx]!.audio_url}
            src={listeningParts[activePartIdx]!.audio_url}
            controls={!isFullTest}
            autoPlay={isFullTest}
            onEnded={() => {
              if (activePartIdx < listeningParts.length - 1) {
                setActivePartIdx((i) => i + 1);
              } else {
                setListeningReviewCountdown(listeningReviewSeconds);
              }
            }}
            className="h-8 max-w-md"
          />
          {isFullTest && (
            <span className="font-mono text-[11px] font-semibold text-brand">
              ONE-PLAY RULE ACTIVE
            </span>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* READING SPLIT-SCREEN */}
        {skill === "reading" && readingPassages[activePartIdx] && (
          <>
            <div
              style={{ width: `${splitPercent}%` }}
              className="h-full overflow-y-auto border-r border-border-subtle p-6 sm:p-8"
            >
              <TokenizedPassage
                passagePart={readingPassages[activePartIdx]!.part_number}
                title={readingPassages[activePartIdx]!.title}
                subtitle={readingPassages[activePartIdx]!.subtitle}
                paragraphs={readingPassages[activePartIdx]!.paragraphs}
                highlights={draft.highlights}
                fontSize={fontSize}
                evidenceQuotes={evidenceQuotes}
                onAddHighlight={(hl) => addHighlight(sessionKey, hl)}
                onRemoveHighlight={(id) => removeHighlight(sessionKey, id)}
              />
            </div>

            {/* Resizable Divider */}
            <div
              onMouseDown={handleSplitDrag}
              title="Drag to resize panes"
              className="hidden lg:flex w-1.5 cursor-col-resize items-center justify-center bg-border-subtle/50 hover:bg-brand/40 transition-colors"
            >
              <div className="h-8 w-0.5 rounded-full bg-border-strong" />
            </div>

            <div
              style={{ width: `${100 - splitPercent}%` }}
              className="h-full overflow-y-auto p-6 space-y-6"
            >
              {readingPassages[activePartIdx]!.question_groups.map((group) => (
                <QuestionRenderer
                  key={group.id}
                  group={group}
                  answers={draft.answers}
                  multiAnswers={draft.multiAnswers}
                  flagged={draft.flagged}
                  disabled={Boolean(objectiveResult) || proctor.isLocked}
                  onAnswer={(qNum, val) => setAnswer(sessionKey, qNum, val)}
                  onToggleMulti={(qNum, letter, max) =>
                    toggleMultiAnswer(sessionKey, qNum, letter, max)
                  }
                  onToggleFlag={(qNum) => toggleFlag(sessionKey, qNum)}
                />
              ))}
            </div>
          </>
        )}

        {/* LISTENING WORKSPACE */}
        {skill === "listening" && listeningParts[activePartIdx] && (
          <div className="mx-auto h-full w-full max-w-4xl overflow-y-auto p-6 space-y-6">
            <div className="rounded-xl border border-border-subtle bg-surface p-4 text-xs text-ink-muted">
              <strong className="text-ink">Context:</strong>{" "}
              {listeningParts[activePartIdx]!.context}
            </div>
            {listeningParts[activePartIdx]!.question_groups.map((group) => (
              <QuestionRenderer
                key={group.id}
                group={group}
                answers={draft.answers}
                multiAnswers={draft.multiAnswers}
                flagged={draft.flagged}
                disabled={Boolean(objectiveResult) || proctor.isLocked}
                onAnswer={(qNum, val) => setAnswer(sessionKey, qNum, val)}
                onToggleMulti={(qNum, letter, max) =>
                  toggleMultiAnswer(sessionKey, qNum, letter, max)
                }
                onToggleFlag={(qNum) => toggleFlag(sessionKey, qNum)}
              />
            ))}
          </div>
        )}

        {/* WRITING SPLIT-SCREEN */}
        {skill === "writing" && activeWritingTask && (
          <div className="grid h-full w-full grid-cols-1 divide-y divide-border-subtle lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            {/* Left: Prompt */}
            <div className="h-full overflow-y-auto p-6 sm:p-8">
              <span className="font-mono text-xs font-semibold uppercase text-brand">
                Writing Task {activeWritingTask.part_number} · Recommended{" "}
                {activeWritingTask.recommended_minutes} mins
              </span>
              <h2 className="mt-2 font-display text-xl font-bold text-ink">
                {activeWritingTask.title}
              </h2>
              {activeWritingTask.visual_url && (
                <div className="mt-4 overflow-hidden rounded-xl border border-border-subtle bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeWritingTask.visual_url}
                    alt={activeWritingTask.title}
                    className="max-h-80 w-full object-contain"
                  />
                </div>
              )}
              <div
                className="mt-4 whitespace-pre-line font-serif leading-relaxed text-ink-muted"
                style={{ fontSize: `${fontSize}px` }}
              >
                {activeWritingTask.prompt}
              </div>

              {writingError && (
                <div className="mt-6 rounded-xl border border-danger/40 bg-danger/10 p-4 text-xs text-danger">
                  {writingError}
                </div>
              )}

              {writingAiResult && (
                <div className="mt-6 rounded-2xl border border-brand/40 bg-brand-soft/40 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                      <Sparkles className="h-4 w-4" />
                      AI Examiner Evaluation Complete
                    </span>
                    <span className="font-mono text-lg font-bold text-brand">
                      Band {String(writingAiResult.overall_writing_band ?? "—")}
                    </span>
                  </div>
                  <pre className="max-h-72 overflow-auto rounded-lg bg-canvas p-3 font-mono text-[11px] text-ink-muted">
                    {JSON.stringify(writingAiResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Right: Distraction-Free Editor */}
            <div className="flex h-full flex-col bg-surface/30 p-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">
                  {locale === "vi"
                    ? "Trình soạn thảo chuẩn phòng thi (tắt kiểm tra chính tả)"
                    : "Exam-hall editor (spellcheck disabled)"}
                </span>
                <span
                  className={cn(
                    "rounded-full border px-3 py-1 font-mono text-xs font-bold",
                    activeWordCount >= activeWritingTask.min_words
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border-subtle bg-canvas text-ink-muted"
                  )}
                >
                  {activeWordCount} / {activeWritingTask.min_words}+ words
                </span>
              </div>

              <textarea
                value={activeWritingText}
                onChange={(e) =>
                  setWritingText(
                    sessionKey,
                    activeWritingTask.part_number,
                    e.target.value
                  )
                }
                onCopy={() => {
                  internalClipboardRef.current =
                    window.getSelection()?.toString() ?? "";
                }}
                onCut={() => {
                  internalClipboardRef.current =
                    window.getSelection()?.toString() ?? "";
                }}
                onPaste={(e) => {
                  if (!isFullTest) return;
                  const pasted = e.clipboardData.getData("text");
                  if (pasted !== internalClipboardRef.current) {
                    e.preventDefault();
                  }
                }}
                spellCheck={false}
                autoCorrect="off"
                autoComplete="off"
                autoCapitalize="off"
                disabled={proctor.isLocked}
                placeholder={
                  locale === "vi"
                    ? `Viết bài Task ${activeWritingTask.part_number} tại đây... (tự động lưu cục bộ)`
                    : `Write your Task ${activeWritingTask.part_number} response here...`
                }
                className="flex-1 resize-none rounded-xl border border-border-subtle bg-canvas p-5 font-sans leading-relaxed text-ink focus:border-brand focus:outline-none"
                style={{ fontSize: `${fontSize}px` }}
              />
            </div>
          </div>
        )}

        {/* Objective Result Slide-Over Panel */}
        {objectiveResult && (
          <div className="fixed inset-y-14 right-0 z-30 w-full max-w-lg overflow-y-auto border-l border-border-subtle bg-canvas p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4">
              <div>
                <p className="font-mono text-xs uppercase text-brand">
                  Official IDP/BC Conversion
                </p>
                <h3 className="font-display text-2xl font-bold text-ink">
                  Band {objectiveResult.band.toFixed(1)}{" "}
                  <span className="font-mono text-base font-normal text-ink-muted">
                    ({objectiveResult.correct}/{objectiveResult.total})
                  </span>
                </h3>
              </div>
              <Link
                href="/exams"
                className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink"
              >
                {locale === "vi" ? "Kho đề" : "Library"}
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {objectiveResult.breakdown.map((item) => (
                <div
                  key={item.question_number}
                  className={cn(
                    "rounded-xl border p-3.5 text-xs",
                    item.is_correct
                      ? "border-brand/30 bg-brand-soft/30"
                      : "border-danger/30 bg-danger/5"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-ink">
                      Q{item.question_number}
                    </span>
                    {item.is_correct ? (
                      <CheckCircle2 className="h-4 w-4 text-brand" />
                    ) : (
                      <XCircle className="h-4 w-4 text-danger" />
                    )}
                  </div>
                  <p className="mt-1 text-ink-muted">
                    Your answer:{" "}
                    <span className="font-mono font-semibold text-ink">
                      {item.user_answer || "(blank)"}
                    </span>
                    {!item.is_correct && (
                      <>
                        {" "}
                        · Correct:{" "}
                        <span className="font-mono font-semibold text-brand">
                          {item.accepted.join(" / ")}
                        </span>
                      </>
                    )}
                  </p>
                  {(item.explanation_vi || item.explanation) && (
                    <p className="mt-1.5 text-ink-subtle">
                      {locale === "vi"
                        ? item.explanation_vi ?? item.explanation
                        : item.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Part & Question Navigator Bar */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface px-4 py-2.5">
        {/* Part Tabs */}
        <div className="flex items-center gap-1.5">
          {skill === "reading" &&
            readingPassages.map((p, idx) => (
              <button
                key={p.part_number}
                type="button"
                onClick={() => setActivePartIdx(idx)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  activePartIdx === idx
                    ? "bg-brand text-on-brand"
                    : "border border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                )}
              >
                Passage {p.part_number}
              </button>
            ))}

          {skill === "listening" &&
            listeningParts.map((p, idx) => (
              <button
                key={p.part_number}
                type="button"
                onClick={() => setActivePartIdx(idx)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  activePartIdx === idx
                    ? "bg-brand text-on-brand"
                    : "border border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                )}
              >
                Part {p.part_number}
              </button>
            ))}

          {skill === "writing" &&
            writingTasks.map((task, idx) => (
              <button
                key={task.part_number}
                type="button"
                onClick={() => setActivePartIdx(idx)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  activePartIdx === idx
                    ? "bg-brand text-on-brand"
                    : "border border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                )}
              >
                Task {task.part_number}
              </button>
            ))}
        </div>

        {/* Q1-Q40 Pill Strip (Emerald answered, Circular flagged Review) */}
        {allQuestionNumbers.length > 0 && (
          <div className="flex max-w-2xl items-center gap-1 overflow-x-auto py-0.5">
            {allQuestionNumbers.map((qNum) => {
              const isAnswered = Boolean(draft.answers[qNum]?.trim());
              const isFlagged = draft.flagged.includes(qNum);
              return (
                <button
                  key={qNum}
                  type="button"
                  onClick={() => {
                    document
                      .getElementById(`q-${qNum}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center font-mono text-[11px] font-semibold transition-all cursor-pointer",
                    isFlagged ? "rounded-full ring-2 ring-warning" : "rounded-md",
                    isAnswered
                      ? "bg-brand text-on-brand"
                      : "border border-border-subtle bg-canvas text-ink-muted hover:border-border-strong"
                  )}
                >
                  {qNum}
                </button>
              );
            })}
          </div>
        )}

        {/* Prev / Next Part */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={activePartIdx === 0}
            onClick={() => setActivePartIdx((i) => Math.max(0, i - 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={
              activePartIdx >=
              (skill === "reading"
                ? readingPassages.length - 1
                : skill === "listening"
                ? listeningParts.length - 1
                : writingTasks.length - 1)
            }
            onClick={() => setActivePartIdx((i) => i + 1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
