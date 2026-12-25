"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type HighlightColor = "yellow" | "mint" | "rose";
export type ExamFontSize = 16 | 18 | 20;

export interface PassageHighlight {
  id: string;
  passagePart: number;
  start: number;
  end: number;
  color: HighlightColor;
  note?: string;
}

export interface ExamDraft {
  answers: Record<number, string>;
  multiAnswers: Record<number, string[]>;
  flagged: number[];
  highlights: PassageHighlight[];
  writingTask1: string;
  writingTask2: string;
  updatedAt: number;
}

interface ExamSessionState {
  fontSize: ExamFontSize;
  drafts: Record<string, ExamDraft>;
  setFontSize: (size: ExamFontSize) => void;
  setAnswer: (sessionKey: string, qNum: number, value: string) => void;
  toggleMultiAnswer: (
    sessionKey: string,
    qNum: number,
    optionLetter: string,
    maxSelect: number
  ) => void;
  toggleFlag: (sessionKey: string, qNum: number) => void;
  addHighlight: (sessionKey: string, hl: Omit<PassageHighlight, "id">) => void;
  removeHighlight: (sessionKey: string, id: string) => void;
  setWritingText: (sessionKey: string, task: 1 | 2, text: string) => void;
  clearDraft: (sessionKey: string) => void;
}

const EMPTY_DRAFT: ExamDraft = {
  answers: {},
  multiAnswers: {},
  flagged: [],
  highlights: [],
  writingTask1: "",
  writingTask2: "",
  updatedAt: 0,
};

export const useExamSessionStore = create<ExamSessionState>()(
  persist(
    (set) => ({
      fontSize: 16,
      drafts: {},
      setFontSize: (fontSize) => set({ fontSize }),
      setAnswer: (sessionKey, qNum, value) =>
        set((state) => {
          const prev = state.drafts[sessionKey] ?? EMPTY_DRAFT;
          return {
            drafts: {
              ...state.drafts,
              [sessionKey]: {
                ...prev,
                answers: { ...prev.answers, [qNum]: value },
                updatedAt: Date.now(),
              },
            },
          };
        }),
      toggleMultiAnswer: (sessionKey, qNum, optionLetter, maxSelect) =>
        set((state) => {
          const prev = state.drafts[sessionKey] ?? EMPTY_DRAFT;
          const current = prev.multiAnswers[qNum] ?? [];
          let next: string[];
          if (current.includes(optionLetter)) {
            next = current.filter((x) => x !== optionLetter);
          } else if (current.length < maxSelect) {
            next = [...current, optionLetter];
          } else {
            next = [...current.slice(1), optionLetter];
          }
          return {
            drafts: {
              ...state.drafts,
              [sessionKey]: {
                ...prev,
                multiAnswers: { ...prev.multiAnswers, [qNum]: next },
                answers: { ...prev.answers, [qNum]: next.join(",") },
                updatedAt: Date.now(),
              },
            },
          };
        }),
      toggleFlag: (sessionKey, qNum) =>
        set((state) => {
          const prev = state.drafts[sessionKey] ?? EMPTY_DRAFT;
          const exists = prev.flagged.includes(qNum);
          return {
            drafts: {
              ...state.drafts,
              [sessionKey]: {
                ...prev,
                flagged: exists
                  ? prev.flagged.filter((n) => n !== qNum)
                  : [...prev.flagged, qNum],
                updatedAt: Date.now(),
              },
            },
          };
        }),
      addHighlight: (sessionKey, hl) =>
        set((state) => {
          const prev = state.drafts[sessionKey] ?? EMPTY_DRAFT;
          const id = `${hl.passagePart}-${hl.start}-${hl.end}-${Date.now()}`;
          return {
            drafts: {
              ...state.drafts,
              [sessionKey]: {
                ...prev,
                highlights: [...prev.highlights, { ...hl, id }],
                updatedAt: Date.now(),
              },
            },
          };
        }),
      removeHighlight: (sessionKey, id) =>
        set((state) => {
          const prev = state.drafts[sessionKey] ?? EMPTY_DRAFT;
          return {
            drafts: {
              ...state.drafts,
              [sessionKey]: {
                ...prev,
                highlights: prev.highlights.filter((h) => h.id !== id),
                updatedAt: Date.now(),
              },
            },
          };
        }),
      setWritingText: (sessionKey, task, text) =>
        set((state) => {
          const prev = state.drafts[sessionKey] ?? EMPTY_DRAFT;
          return {
            drafts: {
              ...state.drafts,
              [sessionKey]: {
                ...prev,
                writingTask1: task === 1 ? text : prev.writingTask1,
                writingTask2: task === 2 ? text : prev.writingTask2,
                updatedAt: Date.now(),
              },
            },
          };
        }),
      clearDraft: (sessionKey) =>
        set((state) => {
          const copy = { ...state.drafts };
          delete copy[sessionKey];
          return { drafts: copy };
        }),
    }),
    {
      name: "green-ielts-exam-drafts-v1",
    }
  )
);
