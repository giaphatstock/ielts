"use client";

import React, { useMemo, useState } from "react";
import { StickyNote, Trash2, Highlighter } from "lucide-react";
import {
  type HighlightColor,
  type PassageHighlight,
} from "@/store/exam-session";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageProvider";

interface TokenizedPassageProps {
  passagePart: number;
  title: string;
  subtitle?: string;
  paragraphs: { label?: string; text: string }[];
  highlights: PassageHighlight[];
  fontSize: number;
  evidenceQuotes?: string[];
  onAddHighlight: (hl: Omit<PassageHighlight, "id">) => void;
  onRemoveHighlight: (id: string) => void;
}

interface Token {
  index: number;
  text: string;
  isSpace: boolean;
}

export function TokenizedPassage({
  passagePart,
  title,
  subtitle,
  paragraphs,
  highlights,
  fontSize,
  evidenceQuotes = [],
  onAddHighlight,
  onRemoveHighlight,
}: TokenizedPassageProps) {
  const { locale } = useLanguage();
  const [selectionRange, setSelectionRange] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [showNoteBox, setShowNoteBox] = useState(false);

  // Build deterministic global token indices across all paragraphs
  const tokenizedParagraphs = useMemo(() => {
    let cursor = 0;
    return paragraphs.map((p) => {
      const rawParts = p.text.split(/(\s+)/);
      const tokens: Token[] = rawParts.map((part) => ({
        index: cursor++,
        text: part,
        isSpace: /^\s+$/.test(part),
      }));
      return { ...p, tokens };
    });
  }, [paragraphs]);

  const partHighlights = useMemo(
    () => highlights.filter((h) => h.passagePart === passagePart),
    [highlights, passagePart]
  );

  // Map token index -> highlight object
  const tokenHighlightMap = useMemo(() => {
    const map = new Map<number, PassageHighlight>();
    for (const hl of partHighlights) {
      for (let i = hl.start; i <= hl.end; i++) {
        map.set(i, hl);
      }
    }
    return map;
  }, [partHighlights]);

  const handleMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;

    const anchorEl = (
      sel.anchorNode?.nodeType === Node.TEXT_NODE
        ? sel.anchorNode.parentElement
        : (sel.anchorNode as HTMLElement | null)
    )?.closest("[data-token-idx]") as HTMLElement | null;

    const focusEl = (
      sel.focusNode?.nodeType === Node.TEXT_NODE
        ? sel.focusNode.parentElement
        : (sel.focusNode as HTMLElement | null)
    )?.closest("[data-token-idx]") as HTMLElement | null;

    if (!anchorEl || !focusEl) return;

    const idxA = Number(anchorEl.dataset.tokenIdx);
    const idxB = Number(focusEl.dataset.tokenIdx);
    if (Number.isNaN(idxA) || Number.isNaN(idxB)) return;

    setSelectionRange({
      start: Math.min(idxA, idxB),
      end: Math.max(idxA, idxB),
    });
    setShowNoteBox(false);
    setNoteInput("");
  };

  const applyHighlight = (color: HighlightColor) => {
    if (!selectionRange) return;
    onAddHighlight({
      passagePart,
      start: selectionRange.start,
      end: selectionRange.end,
      color,
      note: noteInput.trim() || undefined,
    });
    setSelectionRange(null);
    setNoteInput("");
    setShowNoteBox(false);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div
      data-allow-highlight-menu="true"
      onMouseUp={handleMouseUp}
      className="relative"
    >
      {/* Floating Selection Toolbar */}
      {selectionRange && (
        <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand/40 bg-canvas px-3 py-2 shadow-lg">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted">
            <Highlighter className="h-3.5 w-3.5 text-brand" />
            {locale === "vi" ? "Đánh dấu:" : "Highlight:"}
          </span>
          <button
            type="button"
            onClick={() => applyHighlight("yellow")}
            className="h-6 w-6 rounded-full hl-yellow border border-border-strong cursor-pointer"
            title="Yellow"
          />
          <button
            type="button"
            onClick={() => applyHighlight("mint")}
            className="h-6 w-6 rounded-full hl-mint border border-border-strong cursor-pointer"
            title="Mint"
          />
          <button
            type="button"
            onClick={() => applyHighlight("rose")}
            className="h-6 w-6 rounded-full hl-rose border border-border-strong cursor-pointer"
            title="Rose"
          />
          <button
            type="button"
            onClick={() => setShowNoteBox((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 py-1 text-xs text-ink hover:border-border-strong cursor-pointer"
          >
            <StickyNote className="h-3 w-3 text-brand" />
            {locale === "vi" ? "Ghi chú" : "Note"}
          </button>
          <button
            type="button"
            onClick={() => setSelectionRange(null)}
            className="ml-auto text-xs text-ink-subtle hover:text-ink cursor-pointer"
          >
            ✕
          </button>

          {showNoteBox && (
            <div className="mt-1 flex w-full items-center gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Nhập ghi chú cho đoạn đã chọn..."
                    : "Add inline note..."
                }
                className="h-8 flex-1 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={() => applyHighlight("yellow")}
                className="h-8 rounded-lg bg-brand px-3 text-xs font-semibold text-on-brand cursor-pointer"
              >
                {locale === "vi" ? "Lưu" : "Save"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Passage Header */}
      <div className="mb-6">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-ink">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1.5 font-serif text-sm italic text-ink-muted">
            {subtitle}
          </p>
        )}
      </div>

      {/* Paragraphs with Token-Indexed Spans */}
      <div
        className="space-y-5 font-serif leading-[1.8] text-ink"
        style={{ fontSize: `${fontSize}px` }}
      >
        {tokenizedParagraphs.map((para, pIdx) => {
          const matchedEvidence = evidenceQuotes.some((q) =>
            para.text.toLowerCase().includes(q.toLowerCase().slice(0, 28))
          );

          return (
            <div
              key={pIdx}
              className={cn(
                "rounded-xl transition-colors",
                matchedEvidence &&
                  "border-l-2 border-brand bg-brand-soft/40 pl-3 py-1.5"
              )}
            >
              {para.label && (
                <span className="mr-2.5 inline-flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-surface font-mono text-xs font-bold text-brand align-middle">
                  {para.label}
                </span>
              )}
              {para.tokens.map((tok) => {
                const hl = tokenHighlightMap.get(tok.index);
                if (tok.isSpace) {
                  return (
                    <span key={tok.index} data-token-idx={tok.index}>
                      {tok.text}
                    </span>
                  );
                }
                return (
                  <span
                    key={tok.index}
                    data-token-idx={tok.index}
                    title={hl?.note}
                    className={cn(
                      hl?.color === "yellow" && "hl-yellow",
                      hl?.color === "mint" && "hl-mint",
                      hl?.color === "rose" && "hl-rose",
                      hl?.note && "underline decoration-dotted decoration-brand"
                    )}
                  >
                    {tok.text}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Active Highlights / Notes List */}
      {partHighlights.length > 0 && (
        <div className="mt-8 border-t border-border-subtle pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            {locale === "vi"
              ? `Đánh dấu & Ghi chú (${partHighlights.length})`
              : `Highlights & Notes (${partHighlights.length})`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {partHighlights.map((hl) => (
              <div
                key={hl.id}
                className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink"
              >
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    hl.color === "yellow" && "hl-yellow",
                    hl.color === "mint" && "hl-mint",
                    hl.color === "rose" && "hl-rose"
                  )}
                />
                <span>
                  {hl.note
                    ? hl.note
                    : `Tokens #${hl.start}–${hl.end}`}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveHighlight(hl.id)}
                  className="text-ink-subtle hover:text-danger cursor-pointer"
                  aria-label="Remove highlight"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
