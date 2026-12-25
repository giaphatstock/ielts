"use client";

import React from "react";
import {
  DndContext,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Flag, GripVertical, X } from "lucide-react";
import type { QuestionGroup } from "@/lib/ielts/exam-schema";
import { cn } from "@/lib/utils";

interface QuestionRendererProps {
  group: QuestionGroup;
  answers: Record<number, string>;
  multiAnswers: Record<number, string[]>;
  flagged: number[];
  disabled?: boolean;
  onAnswer: (qNum: number, value: string) => void;
  onToggleMulti: (qNum: number, letter: string, maxSelect: number) => void;
  onToggleFlag: (qNum: number) => void;
}

function DraggableChip({
  id,
  label,
  used,
}: {
  id: string;
  label: string;
  used?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium select-none cursor-grab active:cursor-grabbing transition-colors",
        isDragging
          ? "z-30 border-brand bg-brand text-on-brand shadow-lg"
          : used
          ? "border-border-subtle bg-surface/60 text-ink-subtle opacity-60"
          : "border-border-strong bg-canvas text-ink hover:border-brand"
      )}
    >
      <GripVertical className="h-3 w-3 opacity-60" />
      <span>{label}</span>
    </div>
  );
}

function DroppableSlot({
  qNum,
  currentLabel,
  placeholder,
  inline = false,
  onClear,
}: {
  qNum: number;
  currentLabel?: string;
  placeholder: string;
  inline?: boolean;
  onClear: () => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: `slot-${qNum}` });

  return (
    <span
      ref={setNodeRef}
      className={cn(
        "inline-flex items-center justify-between gap-1.5 rounded-lg border-2 border-dashed px-2.5 py-1 font-mono text-xs transition-colors align-middle",
        inline ? "mx-1 min-w-[130px]" : "w-full min-h-[38px]",
        isOver
          ? "border-brand bg-brand-soft text-brand"
          : currentLabel
          ? "border-solid border-brand bg-brand-soft/60 text-ink font-sans font-medium"
          : "border-border-strong bg-surface text-ink-subtle"
      )}
    >
      <span className="truncate">{currentLabel ?? placeholder}</span>
      {currentLabel && (
        <button
          type="button"
          onClick={onClear}
          className="ml-1 shrink-0 rounded p-0.5 text-ink-muted hover:text-danger cursor-pointer"
          aria-label={`Clear Q${qNum}`}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}

export function QuestionRenderer({
  group,
  answers,
  multiAnswers,
  flagged,
  disabled = false,
  onAnswer,
  onToggleMulti,
  onToggleFlag,
}: QuestionRendererProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    if (disabled) return;
    const { active, over } = event;
    if (!over) return;
    const overId = String(over.id);
    if (!overId.startsWith("slot-")) return;
    const targetQ = Number(overId.replace("slot-", ""));
    const chipId = String(active.id);
    if (!Number.isNaN(targetQ)) {
      onAnswer(targetQ, chipId);
    }
  };

  const renderFlagButton = (qNum: number) => {
    const isFlagged = flagged.includes(qNum);
    return (
      <button
        type="button"
        onClick={() => onToggleFlag(qNum)}
        title="Flag for review"
        className={cn(
          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
          isFlagged
            ? "border-warning bg-warning/15 text-warning"
            : "border-transparent text-ink-subtle hover:border-border-subtle hover:text-ink"
        )}
      >
        <Flag className="h-3 w-3" />
      </button>
    );
  };

  const renderInlineTemplate = (
    template: string,
    mode: "typed" | "drag"
  ) => {
    const parts = template.split(/(\{\{\d+\}\})/g);
    const wordBank = group.word_bank ?? [];
    return (
      <p className="text-sm leading-8 text-ink">
        {parts.map((part, idx) => {
          const m = /^\{\{(\d+)\}\}$/.exec(part);
          if (!m) return <React.Fragment key={idx}>{part}</React.Fragment>;
          const qNum = Number(m[1]);
          if (mode === "typed") {
            return (
              <input
                key={idx}
                id={`q-${qNum}`}
                type="text"
                disabled={disabled}
                value={answers[qNum] ?? ""}
                onChange={(e) => onAnswer(qNum, e.target.value)}
                placeholder={`(${qNum})`}
                className="mx-1 inline-block h-7 w-36 rounded-md border border-border-strong bg-canvas px-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              />
            );
          }
          const assignedId = answers[qNum];
          const assignedLabel = wordBank.find((w) => w.id === assignedId)?.label;
          return (
            <DroppableSlot
              key={idx}
              qNum={qNum}
              inline
              currentLabel={assignedLabel}
              placeholder={`Drop Q${qNum}`}
              onClear={() => onAnswer(qNum, "")}
            />
          );
        })}
      </p>
    );
  };

  const usedBankIds = new Set(
    group.questions.map((q) => answers[q.number]).filter(Boolean)
  );

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-5">
      <div className="mb-4 border-b border-border-subtle pb-3">
        <span className="font-mono text-xs font-bold text-brand">
          Questions {group.range[0]}–{group.range[1]}
        </span>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {group.instruction}
        </p>
      </div>

      {/* 1. TFNG & YNNG */}
      {(group.type === "tfng" || group.type === "ynng") && (
        <div className="space-y-4">
          {group.questions.map((q) => {
            const opts =
              group.type === "tfng"
                ? ["TRUE", "FALSE", "NOT GIVEN"]
                : ["YES", "NO", "NOT GIVEN"];
            return (
              <div
                key={q.number}
                id={`q-${q.number}`}
                className="rounded-xl border border-border-subtle bg-canvas p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-ink">
                    <span className="mr-2 font-mono text-xs font-bold text-brand">
                      {q.number}.
                    </span>
                    {q.prompt}
                  </p>
                  {renderFlagButton(q.number)}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {opts.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => onAnswer(q.number, opt)}
                      className={cn(
                        "rounded-lg border py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer",
                        answers[q.number] === opt
                          ? "border-brand bg-brand text-on-brand"
                          : "border-border-subtle bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. MCQ SINGLE */}
      {group.type === "mcq_single" && (
        <div className="space-y-4">
          {group.questions.map((q) => (
            <div
              key={q.number}
              id={`q-${q.number}`}
              className="rounded-xl border border-border-subtle bg-canvas p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-ink">
                  <span className="mr-2 font-mono text-xs font-bold text-brand">
                    {q.number}.
                  </span>
                  {q.prompt}
                </p>
                {renderFlagButton(q.number)}
              </div>
              <div className="mt-3 space-y-2">
                {(q.options ?? []).map((opt) => {
                  const letter = opt.trim().charAt(0).toUpperCase();
                  const selected = answers[q.number] === letter;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => onAnswer(q.number, letter)}
                      className={cn(
                        "flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                        selected
                          ? "border-brand bg-brand-soft text-ink font-medium"
                          : "border-border-subtle bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[10px]",
                          selected
                            ? "border-brand bg-brand text-on-brand"
                            : "border-border-strong"
                        )}
                      >
                        {letter}
                      </span>
                      <span>{opt.slice(2).trim() || opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. MCQ MULTI */}
      {group.type === "mcq_multi" && (
        <div className="space-y-4">
          {group.questions.map((q) => {
            const maxSelect = q.max_select ?? 2;
            const selectedArr = multiAnswers[q.number] ?? [];
            return (
              <div
                key={q.number}
                id={`q-${q.number}`}
                className="rounded-xl border border-border-subtle bg-canvas p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{q.prompt}</p>
                  {renderFlagButton(q.number)}
                </div>
                <div className="mt-3 space-y-2">
                  {(q.options ?? []).map((opt) => {
                    const letter = opt.trim().charAt(0).toUpperCase();
                    const checked = selectedArr.includes(letter);
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={disabled}
                        onClick={() => onToggleMulti(q.number, letter, maxSelect)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                          checked
                            ? "border-brand bg-brand-soft text-ink font-medium"
                            : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border font-mono text-[10px]",
                            checked
                              ? "border-brand bg-brand text-on-brand"
                              : "border-border-strong"
                          )}
                        >
                          {checked ? "✓" : letter}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. FILL BLANK & SHORT ANSWER */}
      {(group.type === "fill_blank" || group.type === "short_answer") && (
        <div className="space-y-3">
          {group.questions.map((q) => {
            const hasPlaceholder = q.prompt.includes(`{{${q.number}}}`);
            return (
              <div
                key={q.number}
                id={`q-${q.number}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas p-3.5"
              >
                <div className="flex-1 text-sm text-ink">
                  <span className="mr-2 font-mono text-xs font-bold text-brand">
                    {q.number}.
                  </span>
                  {hasPlaceholder ? (
                    q.prompt.split(`{{${q.number}}}`).map((chunk, i, arr) => (
                      <React.Fragment key={i}>
                        {chunk}
                        {i < arr.length - 1 && (
                          <input
                            type="text"
                            disabled={disabled}
                            value={answers[q.number] ?? ""}
                            onChange={(e) => onAnswer(q.number, e.target.value)}
                            placeholder={`Q${q.number}`}
                            className="mx-1.5 inline-block h-8 w-40 rounded-lg border border-border-strong bg-surface px-2.5 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                          />
                        )}
                      </React.Fragment>
                    ))
                  ) : (
                    <>
                      <span>{q.prompt}</span>
                      <input
                        type="text"
                        disabled={disabled}
                        value={answers[q.number] ?? ""}
                        onChange={(e) => onAnswer(q.number, e.target.value)}
                        placeholder="Type your answer..."
                        className="mt-2 block h-9 w-full rounded-lg border border-border-strong bg-surface px-3 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                      />
                    </>
                  )}
                </div>
                {renderFlagButton(q.number)}
              </div>
            );
          })}
        </div>
      )}

      {/* 5. TABLE COMPLETION */}
      {group.type === "table_completion" && group.table_rows && (
        <div className="overflow-x-auto rounded-xl border border-border-subtle bg-canvas">
          <table className="w-full text-left text-xs">
            {group.table_headers && (
              <thead className="border-b border-border-subtle bg-surface">
                <tr>
                  {group.table_headers.map((h) => (
                    <th key={h} className="px-3.5 py-2.5 font-semibold text-ink">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-border-subtle">
              {group.table_rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-3 text-ink-muted">
                      {renderInlineTemplate(cell, "typed")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. SUMMARY COMPLETION (TYPED) */}
      {group.type === "summary_completion_typed" && group.template_text && (
        <div className="rounded-xl border border-border-subtle bg-canvas p-4">
          {renderInlineTemplate(group.template_text, "typed")}
        </div>
      )}

      {/* 7. SUMMARY COMPLETION (DRAG-AND-DROP @dnd-kit) */}
      {group.type === "summary_completion_drag" && group.template_text && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="space-y-4">
            <div className="rounded-xl border border-border-subtle bg-canvas p-4">
              {renderInlineTemplate(group.template_text, "drag")}
            </div>
            <div className="rounded-xl border border-border-subtle bg-canvas p-3.5">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Word Bank (Drag into gaps)
              </p>
              <div className="flex flex-wrap gap-2">
                {(group.word_bank ?? []).map((chip) => (
                  <DraggableChip
                    key={chip.id}
                    id={chip.id}
                    label={`${chip.id}. ${chip.label}`}
                    used={usedBankIds.has(chip.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        </DndContext>
      )}

      {/* 8. MATCHING HEADINGS (DRAG-AND-DROP @dnd-kit) */}
      {group.type === "matching_headings" && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="space-y-4">
            <div className="space-y-2.5">
              {group.questions.map((q) => {
                const assignedId = answers[q.number];
                const assignedLabel = (group.word_bank ?? []).find(
                  (w) => w.id === assignedId
                )?.label;
                return (
                  <div
                    key={q.number}
                    id={`q-${q.number}`}
                    className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-canvas p-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-2 sm:w-32 shrink-0">
                      <span className="font-mono text-xs font-bold text-brand">
                        Q{q.number}
                      </span>
                      <span className="text-xs font-semibold text-ink">
                        {q.prompt}
                      </span>
                    </div>
                    <div className="flex-1">
                      <DroppableSlot
                        qNum={q.number}
                        currentLabel={assignedLabel}
                        placeholder="Drag heading card here..."
                        onClear={() => onAnswer(q.number, "")}
                      />
                    </div>
                    {renderFlagButton(q.number)}
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-border-subtle bg-canvas p-3.5">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                List of Headings (Drag onto Paragraph slots)
              </p>
              <div className="flex flex-col gap-2">
                {(group.word_bank ?? []).map((chip) => (
                  <DraggableChip
                    key={chip.id}
                    id={chip.id}
                    label={chip.label}
                    used={usedBankIds.has(chip.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        </DndContext>
      )}

      {/* 9. MATCHING FEATURES */}
      {group.type === "matching_features" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-border-subtle bg-canvas p-3 text-xs text-ink-muted space-y-1">
            {(group.word_bank ?? []).map((opt) => (
              <div key={opt.id}>
                <span className="font-mono font-bold text-brand mr-2">
                  {opt.id}
                </span>
                {opt.label}
              </div>
            ))}
          </div>
          {group.questions.map((q) => (
            <div
              key={q.number}
              id={`q-${q.number}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas p-3"
            >
              <span className="text-sm text-ink">
                <span className="mr-2 font-mono text-xs font-bold text-brand">
                  {q.number}.
                </span>
                {q.prompt}
              </span>
              <div className="flex items-center gap-2">
                <select
                  disabled={disabled}
                  value={answers[q.number] ?? ""}
                  onChange={(e) => onAnswer(q.number, e.target.value)}
                  className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                >
                  <option value="">Select...</option>
                  {(group.word_bank ?? []).map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.id} — {opt.label}
                    </option>
                  ))}
                </select>
                {renderFlagButton(q.number)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 10. DIAGRAM / MAP LABELLING */}
      {group.type === "diagram_map_labelling" && (
        <div className="space-y-4">
          {group.diagram_svg && (
            <div className="relative overflow-hidden rounded-xl border border-border-subtle bg-canvas p-3">
              <div
                className="w-full text-ink"
                dangerouslySetInnerHTML={{ __html: group.diagram_svg }}
              />
              {(group.hotspots ?? []).map((spot) => (
                <div
                  key={spot.question_number}
                  style={{
                    left: `${spot.x_percent}%`,
                    top: `${spot.y_percent}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <select
                    disabled={disabled}
                    value={answers[spot.question_number] ?? ""}
                    onChange={(e) =>
                      onAnswer(spot.question_number, e.target.value)
                    }
                    className="h-7 rounded-md border border-brand bg-canvas px-1.5 font-mono text-[11px] font-bold text-ink shadow-md focus:outline-none"
                  >
                    <option value="">Q{spot.question_number}</option>
                    {(group.word_bank ?? []).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.id}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(group.word_bank ?? []).map((opt) => (
              <div
                key={opt.id}
                className="rounded-lg border border-border-subtle bg-canvas px-3 py-1.5 text-xs text-ink-muted"
              >
                <span className="font-mono font-bold text-brand mr-2">
                  {opt.id}.
                </span>
                {opt.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
