"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Mic,
  MicOff,
  Volume2,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Clock,
  Loader2,
  FileText,
  AlertCircle,
} from "lucide-react";
import {
  ExaminerAvatar,
  type ExaminerState,
} from "@/components/speaking/ExaminerAvatar";
import { AccessibilityPopover } from "@/components/exam/AccessibilityPopover";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";
import type { SpeakingGradingOutput } from "@/lib/ai/rubric-schemas";

export interface PublicSpeakingData {
  duration_seconds: number;
  part1: { topic: string; questions: string[] };
  part2: {
    title: string;
    cue_card_prompt: string;
    bullet_points: string[];
    closing_line: string;
    prep_seconds: number;
    speak_seconds: number;
  };
  part3: { topic: string; questions: string[] };
}

interface SpeakingRoomProps {
  slug: string;
  title: string;
  speaking: PublicSpeakingData;
}

type Stage = "hardware_check" | "part1" | "part2_prep" | "part2_speak" | "part3" | "report";

interface TranscriptEntry {
  speaker: "examiner" | "candidate";
  part: number;
  text: string;
}

interface SpeakingReportResponse extends SpeakingGradingOutput {
  transcript?: string;
  provider?: string;
  model?: string;
}

export function SpeakingRoom({ slug, title, speaking }: SpeakingRoomProps) {
  const { locale } = useLanguage();

  const [stage, setStage] = useState<Stage>("hardware_check");
  const [examinerState, setExaminerState] = useState<ExaminerState>("idle");
  const [mouthLevel, setMouthLevel] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [micReady, setMicReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [currentExaminerPrompt, setCurrentExaminerPrompt] = useState("");
  const [liveCandidateText, setLiveCandidateText] = useState("");
  const [scratchpad, setScratchpad] = useState("");
  const [part2Timer, setPart2Timer] = useState(speaking.part2.prep_seconds);
  const [transcriptLog, setTranscriptLog] = useState<TranscriptEntry[]>([]);
  const [grading, setGrading] = useState(false);
  const [report, setReport] = useState<SpeakingReportResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const mouthAnimRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Speak Examiner line with Web Speech API + synchronized lip-sync cadence
  const speakExaminerLine = useCallback((text: string) => {
    setCurrentExaminerPrompt(text);
    setExaminerState("speaking");

    if (mouthAnimRef.current) clearInterval(mouthAnimRef.current);

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-GB";
      utter.rate = 0.96;

      const voices = window.speechSynthesis.getVoices();
      const british =
        voices.find((v) => v.lang.startsWith("en-GB")) ??
        voices.find((v) => v.lang.startsWith("en"));
      if (british) utter.voice = british;

      mouthAnimRef.current = setInterval(() => {
        setMouthLevel(0.2 + Math.random() * 0.75);
      }, 95);

      utter.onend = () => {
        if (mouthAnimRef.current) clearInterval(mouthAnimRef.current);
        setMouthLevel(0);
        setExaminerState("listening");
      };
      utter.onerror = () => {
        if (mouthAnimRef.current) clearInterval(mouthAnimRef.current);
        setMouthLevel(0);
        setExaminerState("listening");
      };

      window.speechSynthesis.speak(utter);
    } else {
      setTimeout(() => {
        setMouthLevel(0);
        setExaminerState("listening");
      }, 1500);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mouthAnimRef.current) clearInterval(mouthAnimRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Hardware Check: request mic + animate live audio meter
  const initMicrophone = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i]! - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        setMicLevel(Math.min(1, rms * 5.5));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      setMicReady(true);
    } catch {
      setErrorMsg(
        locale === "vi"
          ? "Không thể truy cập Microphone. Vui lòng cấp quyền micro trong trình duyệt."
          : "Unable to access microphone. Please grant microphone permissions."
      );
    }
  };

  // Start Exam -> Part 1
  const startSpeakingTest = () => {
    setStage("part1");
    setQuestionIdx(0);
    const firstQ = `Good afternoon. Welcome to your IELTS Speaking test. Let's talk about ${speaking.part1.topic}. ${speaking.part1.questions[0]}`;
    setTranscriptLog([{ speaker: "examiner", part: 1, text: firstQ }]);
    speakExaminerLine(firstQ);
  };

  // Part 2 Prep & Speak countdown
  useEffect(() => {
    if (stage !== "part2_prep" && stage !== "part2_speak") return;
    if (part2Timer <= 0) {
      if (stage === "part2_prep") {
        setStage("part2_speak");
        setPart2Timer(speaking.part2.speak_seconds);
        speakExaminerLine(
          "Your one minute preparation time is up. Please begin speaking now."
        );
      }
      return;
    }
    const id = setTimeout(() => setPart2Timer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [stage, part2Timer, speaking.part2.speak_seconds, speakExaminerLine]);

  // Candidate Recording (compressed audio/webm;codecs=opus @ 28kbps + Web Speech live transcript)
  const startRecordingTurn = () => {
    setErrorMsg(null);
    setLiveCandidateText("");
    setIsRecording(true);
    setExaminerState("listening");

    if (mediaStreamRef.current) {
      try {
        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm";
        const recorder = new MediaRecorder(mediaStreamRef.current, {
          mimeType,
          audioBitsPerSecond: 28000,
        });
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.start(1000);
        mediaRecorderRef.current = recorder;
      } catch {
        // Fallback to transcript-only if MediaRecorder unsupported
      }
    }

    // Browser Web Speech API for zero-cost live transcription
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (SpeechRecCtor) {
      const rec = new SpeechRecCtor() as {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<{ 0: { transcript: string } }>;
        }) => void;
        start: () => void;
        stop: () => void;
      };
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i]?.[0]?.transcript + " ";
        }
        setLiveCandidateText(combined.trim());
      };
      try {
        rec.start();
        speechRecRef.current = rec;
      } catch {
        // Ignore if already started
      }
    }
  };

  const stopRecordingAndAdvance = async () => {
    setIsRecording(false);
    try {
      speechRecRef.current?.stop();
    } catch {
      // Ignore
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }

    const answerText =
      liveCandidateText.trim() || "(Spoken audio recorded for AI evaluation)";
    const currentPartNum =
      stage === "part1" ? 1 : stage === "part3" ? 3 : 2;

    const updatedLog: TranscriptEntry[] = [
      ...transcriptLog,
      { speaker: "candidate", part: currentPartNum, text: answerText },
    ];
    setTranscriptLog(updatedLog);
    setLiveCandidateText("");

    // Advance State Machine
    if (stage === "part1") {
      const nextIdx = questionIdx + 1;
      if (nextIdx < speaking.part1.questions.length) {
        setQuestionIdx(nextIdx);
        setExaminerState("thinking");
        const res = await fetch("/api/speaking/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            part: 1,
            candidate_text: answerText,
            next_scripted_question: speaking.part1.questions[nextIdx],
          }),
        });
        const data = (await res.json()) as { examiner_reply?: string };
        const reply =
          data.examiner_reply ?? speaking.part1.questions[nextIdx]!;
        setTranscriptLog((prev) => [
          ...prev,
          { speaker: "examiner", part: 1, text: reply },
        ]);
        speakExaminerLine(reply);
      } else {
        // Move to Part 2 Prep
        setStage("part2_prep");
        setPart2Timer(speaking.part2.prep_seconds);
        const intro = `Thank you. Now we move to Part 2. ${speaking.part2.cue_card_prompt} ${speaking.part2.closing_line}`;
        setTranscriptLog((prev) => [
          ...prev,
          { speaker: "examiner", part: 2, text: intro },
        ]);
        speakExaminerLine(intro);
      }
    } else if (stage === "part2_speak") {
      // Move to Part 3
      setStage("part3");
      setQuestionIdx(0);
      const p3First = `Thank you. Now let's discuss ${speaking.part3.topic} in more detail. ${speaking.part3.questions[0]}`;
      setTranscriptLog((prev) => [
        ...prev,
        { speaker: "examiner", part: 3, text: p3First },
      ]);
      speakExaminerLine(p3First);
    } else if (stage === "part3") {
      const nextIdx = questionIdx + 1;
      if (nextIdx < speaking.part3.questions.length) {
        setQuestionIdx(nextIdx);
        setExaminerState("thinking");
        const res = await fetch("/api/speaking/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            part: 3,
            candidate_text: answerText,
            next_scripted_question: speaking.part3.questions[nextIdx],
          }),
        });
        const data = (await res.json()) as { examiner_reply?: string };
        const reply =
          data.examiner_reply ?? speaking.part3.questions[nextIdx]!;
        setTranscriptLog((prev) => [
          ...prev,
          { speaker: "examiner", part: 3, text: reply },
        ]);
        speakExaminerLine(reply);
      } else {
        await submitForAiGrading(updatedLog);
      }
    }
  };

  const submitForAiGrading = async (finalLog: TranscriptEntry[]) => {
    setGrading(true);
    setErrorMsg(null);
    setExaminerState("thinking");

    try {
      const fullTranscript = finalLog
        .map(
          (e) =>
            `[Part ${e.part} - ${e.speaker.toUpperCase()}]: ${e.text}`
        )
        .join("\n");

      const formData = new FormData();
      formData.append("attempt_id", `speaking-${slug}-${Date.now()}`);
      formData.append("exam_slug", slug);
      formData.append("transcript", fullTranscript);

      if (recordedChunksRef.current.length > 0) {
        const audioBlob = new Blob(recordedChunksRef.current, {
          type: "audio/webm",
        });
        formData.append("audio", audioBlob, "speaking-attempt.webm");
      }

      const res = await fetch("/api/grading/speaking", {
        method: "POST",
        body: formData,
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        setErrorMsg(
          locale === "vi"
            ? `Máy chủ chấm Speaking phản hồi chậm (${res.status}). Vui lòng bấm Chấm điểm lại.`
            : `Speaking grading server timed out (${res.status}). Please retry.`
        );
        return;
      }
      if (!res.ok) {
        setErrorMsg(
          (data.error as string | undefined) ?? "Speaking AI grading failed"
        );
        return;
      }

      setReport(data as unknown as SpeakingReportResponse);
      setStage("report");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Grading error");
    } finally {
      setGrading(false);
    }
  };

  const formatSecs = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      {/* Top Bar */}
      <header className="flex h-14 items-center justify-between border-b border-border-subtle bg-surface px-4">
        <div className="flex items-center gap-3">
          <Link
            href="/exams"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="font-display text-sm font-bold text-ink">{title}</p>
            <p className="font-mono text-[11px] text-brand">
              SPEAKING ROOM · REAL-TIME LIP-SYNC EXAMINER
            </p>
          </div>
        </div>

        {/* Part Stepper */}
        <div className="hidden md:flex items-center gap-2 font-mono text-[11px]">
          {[
            { id: "part1", label: "Part 1" },
            { id: "part2_prep", label: "Part 2 Prep" },
            { id: "part2_speak", label: "Part 2 Speak" },
            { id: "part3", label: "Part 3" },
          ].map((step) => (
            <span
              key={step.id}
              className={cn(
                "rounded-full border px-2.5 py-0.5",
                stage === step.id
                  ? "border-brand bg-brand text-on-brand font-bold"
                  : "border-border-subtle bg-canvas text-ink-subtle"
              )}
            >
              {step.label}
            </span>
          ))}
        </div>

        <AccessibilityPopover />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {errorMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4 text-xs text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 1. PRE-TEST HARDWARE CHECK */}
        {stage === "hardware_check" && (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border-subtle bg-surface p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-ink">
              {locale === "vi"
                ? "Kiểm tra Microphone & Loa trước khi vào phòng Speaking"
                : "Pre-Test Microphone & Speaker Check"}
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              {locale === "vi"
                ? "Âm thanh của bạn được nén chuẩn Opus (28kbps) để chấm phát âm & ngữ điệu trực tiếp bằng AI."
                : "Your voice is recorded in compact Opus audio (28kbps) for direct AI pronunciation & prosody evaluation."}
            </p>

            {/* Live Mic Level Bar */}
            <div className="mt-6 rounded-xl border border-border-subtle bg-canvas p-5">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Microphone Input Level</span>
                <span className="font-mono text-brand">
                  {micReady ? "CONNECTED" : "WAITING"}
                </span>
              </div>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={initMicrophone}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-brand cursor-pointer"
                >
                  <Mic className="h-4 w-4 text-brand" />
                  {micReady
                    ? locale === "vi"
                      ? "Microphone đã sẵn sàng"
                      : "Microphone Ready"
                    : locale === "vi"
                    ? "Bật & Kiểm tra Micro"
                    : "Enable & Test Mic"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    speakExaminerLine(
                      "Hello! This is a quick speaker check. Can you hear me clearly?"
                    )
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 text-xs font-medium text-ink hover:border-border-strong cursor-pointer"
                >
                  <Volume2 className="h-4 w-4 text-brand" />
                  {locale === "vi" ? "Thử giọng Giám khảo" : "Test Examiner Voice"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={startSpeakingTest}
              className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {locale === "vi"
                ? "Bắt đầu phòng thi Speaking (Part 1 → 3)"
                : "Enter Speaking Test Room (Part 1 → 3)"}
            </button>
          </div>
        )}

        {/* 2. ACTIVE SPEAKING EXAM STAGE */}
        {stage !== "hardware_check" && stage !== "report" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 7 cols: Examiner Avatar Stage + Candidate Controls */}
            <div className="lg:col-span-7 space-y-5">
              <ExaminerAvatar
                state={examinerState}
                mouthOpenLevel={mouthLevel}
              />

              {/* Current Examiner Prompt Card */}
              <div className="rounded-2xl border border-border-subtle bg-surface p-5">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand">
                  Examiner Prompt
                </p>
                <p className="mt-2 text-base font-medium leading-relaxed text-ink">
                  {currentExaminerPrompt}
                </p>
              </div>

              {/* Candidate Recording Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-canvas p-5">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full",
                      isRecording
                        ? "bg-danger/15 text-danger animate-pulse"
                        : "bg-brand-soft text-brand"
                    )}
                  >
                    {isRecording ? (
                      <Mic className="h-5 w-5" />
                    ) : (
                      <MicOff className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      {isRecording
                        ? locale === "vi"
                          ? "Đang ghi âm câu trả lời của bạn..."
                          : "Recording your response..."
                        : locale === "vi"
                        ? "Nhấn Bắt đầu nói khi sẵn sàng"
                        : "Press Start Speaking when ready"}
                    </p>
                    <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full bg-brand transition-all duration-75"
                        style={{
                          width: `${isRecording ? Math.max(12, Math.round(micLevel * 100)) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {stage === "part2_prep" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStage("part2_speak");
                        setPart2Timer(speaking.part2.speak_seconds);
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand cursor-pointer"
                    >
                      {locale === "vi" ? "Bắt đầu nói Part 2 ngay" : "Start Part 2 Now"}
                    </button>
                  ) : !isRecording ? (
                    <button
                      type="button"
                      disabled={grading}
                      onClick={startRecordingTurn}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-5 text-xs font-semibold text-on-brand hover:bg-brand-hover cursor-pointer"
                    >
                      <Mic className="h-4 w-4" />
                      {locale === "vi" ? "Bắt đầu trả lời" : "Start Speaking"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void stopRecordingAndAdvance()}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-danger px-5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {locale === "vi" ? "Xong lượt & Tiếp tục" : "Finish Turn"}
                    </button>
                  )}

                  {transcriptLog.length >= 2 && !isRecording && (
                    <button
                      type="button"
                      disabled={grading}
                      onClick={() => void submitForAiGrading(transcriptLog)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand bg-brand-soft px-4 text-xs font-semibold text-brand cursor-pointer"
                    >
                      {grading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {locale === "vi" ? "Chấm điểm ngay" : "Finish & Grade"}
                    </button>
                  )}
                </div>
              </div>

              {liveCandidateText && (
                <div className="rounded-xl border border-border-subtle bg-surface p-4 text-xs text-ink-muted">
                  <span className="font-mono text-[10px] uppercase text-brand">
                    Live Transcript:
                  </span>{" "}
                  {liveCandidateText}
                </div>
              )}
            </div>

            {/* Right 5 cols: Part 2 Cue Card & Scratchpad OR Live Conversation Log */}
            <div className="lg:col-span-5 space-y-5">
              {(stage === "part2_prep" || stage === "part2_speak") && (
                <div className="rounded-2xl border-2 border-brand/40 bg-surface p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold uppercase text-brand">
                      Part 2 Cue Card
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold",
                        stage === "part2_speak" && part2Timer <= 15
                          ? "bg-warning/20 text-warning animate-pulse"
                          : "bg-brand-soft text-brand"
                      )}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {stage === "part2_prep" ? "PREP " : "SPEAK "}
                      {formatSecs(part2Timer)}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-ink">
                    {speaking.part2.cue_card_prompt}
                  </p>
                  <ul className="space-y-1.5 text-xs text-ink-muted pl-4 list-disc">
                    {speaking.part2.bullet_points.map((bp) => (
                      <li key={bp}>{bp}</li>
                    ))}
                  </ul>

                  <div className="border-t border-border-subtle pt-3">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink">
                      <FileText className="h-3.5 w-3.5 text-brand" />
                      {locale === "vi"
                        ? "Giấy nháp Part 2 (Scratchpad)"
                        : "Part 2 Scratchpad Notes"}
                    </label>
                    <textarea
                      rows={4}
                      value={scratchpad}
                      onChange={(e) => setScratchpad(e.target.value)}
                      placeholder="Jot down keywords & ideas..."
                      className="w-full rounded-xl border border-border-subtle bg-canvas p-3 text-xs text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-border-subtle bg-surface p-5">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Session Transcript
                </p>
                <div className="mt-3 max-h-96 space-y-3 overflow-y-auto pr-1">
                  {transcriptLog.map((entry, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "rounded-xl p-3 text-xs leading-relaxed",
                        entry.speaker === "examiner"
                          ? "border border-border-subtle bg-canvas text-ink"
                          : "bg-brand-soft/60 text-ink"
                      )}
                    >
                      <span className="font-mono text-[10px] font-bold uppercase text-brand">
                        {entry.speaker} · P{entry.part}
                      </span>
                      <p className="mt-1">{entry.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. DETAILED AI SPEAKING SCORE REPORT */}
        {stage === "report" && report && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/40 bg-brand-soft/40 p-6">
              <div>
                <p className="font-mono text-xs font-semibold uppercase text-brand">
                  IELTS Speaking AI Assessment · {report.provider} ({report.model})
                </p>
                <h2 className="mt-1 font-display text-3xl font-bold text-ink">
                  Overall Speaking Band: {report.overall_speaking_band.toFixed(1)}
                </h2>
              </div>
              <Link
                href="/exams"
                className="inline-flex h-10 items-center rounded-xl bg-brand px-5 text-xs font-semibold text-on-brand"
              >
                {locale === "vi" ? "Quay lại Kho đề" : "Back to Exam Library"}
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Fluency & Coherence", val: report.fluency_and_coherence },
                { label: "Lexical Resource", val: report.lexical_resource },
                {
                  label: "Grammar Range",
                  val: report.grammatical_range_and_accuracy,
                },
                { label: "Pronunciation", val: report.pronunciation },
              ].map((c) => (
                <div
                  key={c.label}
                  className="rounded-2xl border border-border-subtle bg-surface p-5 text-center"
                >
                  <p className="text-xs text-ink-muted">{c.label}</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-brand">
                    {c.val.toFixed(1)}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-ink">
                  {locale === "vi"
                    ? "Phân tích Phát âm & Ngữ điệu"
                    : "Pronunciation & Prosody Feedback"}
                </h3>
                <p className="text-sm leading-relaxed text-ink-muted">
                  {locale === "vi"
                    ? report.acoustic_feedback_vi
                    : report.acoustic_feedback_en}
                </p>

                {report.strengths_vi.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-brand">Điểm mạnh:</p>
                    <ul className="mt-1.5 space-y-1 text-xs text-ink-muted">
                      {report.strengths_vi.map((s) => (
                        <li key={s} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-ink">
                  {locale === "vi"
                    ? "Lỗi chi tiết (IPA / Từ vựng / Ngữ pháp)"
                    : "Annotated Word-Level Issues"}
                </h3>
                <div className="space-y-2.5">
                  {report.annotated_issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border-subtle bg-canvas p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-ink">
                          {issue.word}{" "}
                          {issue.ipa_target && (
                            <span className="text-brand">{issue.ipa_target}</span>
                          )}
                        </span>
                        <span className="rounded bg-brand-soft px-2 py-0.5 font-mono text-[10px] uppercase text-brand">
                          {issue.issue_type}
                        </span>
                      </div>
                      <p className="mt-1 text-ink-muted">
                        → <strong className="text-ink">{issue.suggestion}</strong>
                      </p>
                      <p className="mt-1 text-ink-subtle">
                        {issue.explanation_vi}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface p-6">
              <h3 className="font-display text-base font-bold text-ink">
                Band 8.0+ Upgraded Spoken Response
              </h3>
              <p className="mt-3 font-serif text-sm leading-relaxed text-ink-muted whitespace-pre-line">
                {report.upgraded_sample_response}
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
