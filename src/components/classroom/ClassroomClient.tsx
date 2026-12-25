"use client";

import React, { useState } from "react";
import {
  Copy,
  Check,
  Download,
  Send,
  Users,
  ShieldAlert,
  Building2,
} from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";

interface StudentRow {
  id: string;
  name: string;
  email: string;
  writingRemaining: number;
  writingTotal: number;
  speakingRemaining: number;
  speakingTotal: number;
  latestBand: number;
  violations: number;
}

const DEMO_ROSTER: StudentRow[] = [
  {
    id: "st-1",
    name: "Phạm Gia Huy",
    email: "giahuy.pham@student.vn",
    writingRemaining: 6,
    writingTotal: 8,
    speakingRemaining: 3,
    speakingTotal: 4,
    latestBand: 7.5,
    violations: 0,
  },
  {
    id: "st-2",
    name: "Đỗ Ngọc Hà",
    email: "ngocha.do@student.vn",
    writingRemaining: 5,
    writingTotal: 8,
    speakingRemaining: 2,
    speakingTotal: 4,
    latestBand: 6.5,
    violations: 1,
  },
  {
    id: "st-3",
    name: "Vũ Hoàng Nam",
    email: "hoangnam.vu@student.vn",
    writingRemaining: 7,
    writingTotal: 8,
    speakingRemaining: 4,
    speakingTotal: 4,
    latestBand: 6.0,
    violations: 3,
  },
];

export function ClassroomClient({
  availableExams,
}: {
  availableExams: { slug: string; title: string }[];
}) {
  const { locale } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [selectedExam, setSelectedExam] = useState(
    availableExams[0]?.slug ?? "academic-mock-01"
  );
  const [assignedMsg, setAssignedMsg] = useState<string | null>(null);

  const inviteCode = "CLS-9A4F2B1C";
  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/signup?invite=${inviteCode}`
      : `https://greenielts.vn/signup?invite=${inviteCode}`;

  const seatsUsed = 22;
  const seatLimit = 25;

  const copyInvite = () => {
    navigator.clipboard.writeText(inviteLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const exportCsvReport = () => {
    const headers = [
      "Student Name",
      "Email",
      "Writing Quota Remaining",
      "Speaking Quota Remaining",
      "Latest Band",
      "Proctoring Violations",
    ];
    const rows = DEMO_ROSTER.map((s) => [
      s.name,
      s.email,
      `${s.writingRemaining}/${s.writingTotal}`,
      `${s.speakingRemaining}/${s.speakingTotal}`,
      s.latestBand.toFixed(1),
      String(s.violations),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `green-ielts-classroom-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 md:flex-row md:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 font-mono text-[11px] font-semibold text-brand">
            <Building2 className="h-3.5 w-3.5" />
            B2B CLASSROOM WORKSPACE
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">
            IELTS Fighter Hanoi — Class 7.5A
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {locale === "vi"
              ? "Quản lý ghế học viên, giao đề thi thử chuẩn 3-Strike và xuất báo cáo điểm lớp học."
              : "Manage student seats, assign 3-Strike proctored mock tests, and export class reports."}
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsvReport}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-brand cursor-pointer"
        >
          <Download className="h-4 w-4 text-brand" />
          {locale === "vi"
            ? "Xuất báo cáo Điểm & Vi phạm (CSV)"
            : "Export Class & Proctoring CSV"}
        </button>
      </div>

      {/* Seat Allocation + Invite Link + Assign Mock Test */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-surface p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">
              {locale === "vi" ? "Ghế học viên đang dùng" : "Seat Allocation"}
            </span>
            <Users className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink">
            {seatsUsed} / {seatLimit}{" "}
            <span className="text-xs font-normal text-ink-subtle">seats</span>
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${Math.round((seatsUsed / seatLimit) * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-ink-subtle">
            Mỗi học sinh: Đủ 4 kỹ năng + 8 Full Writing + 4 Full Speaking / tháng
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-6">
          <p className="text-xs font-semibold text-ink-muted">
            {locale === "vi"
              ? "Mã mời & Link tham gia lớp"
              : "Student Invite Code & Link"}
          </p>
          <p className="mt-2 font-mono text-lg font-bold text-brand">
            {inviteCode}
          </p>
          <button
            type="button"
            onClick={copyInvite}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-medium text-ink hover:border-brand cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-brand" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-brand" />
            )}
            {copied
              ? locale === "vi"
                ? "Đã sao chép link mời!"
                : "Invite link copied!"
              : locale === "vi"
              ? "Sao chép Link mời học viên"
              : "Copy Student Invite Link"}
          </button>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-6">
          <p className="text-xs font-semibold text-ink-muted">
            {locale === "vi"
              ? "Giao đề thi thử (Full Test) cho cả lớp"
              : "Assign Mock Test to Class"}
          </p>
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="mt-2 h-9 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
          >
            {availableExams.map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              setAssignedMsg(
                locale === "vi"
                  ? `Đã giao đề "${selectedExam}" cho toàn bộ ${seatsUsed} học viên!`
                  : `Assigned "${selectedExam}" to all ${seatsUsed} students!`
              )
            }
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-brand px-3 text-xs font-semibold text-on-brand hover:bg-brand-hover cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            {locale === "vi" ? "Giao đề ngay" : "Push Assignment"}
          </button>
          {assignedMsg && (
            <p className="mt-2 text-[11px] font-medium text-brand">
              {assignedMsg}
            </p>
          )}
        </div>
      </div>

      {/* Student Roster Table */}
      <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-subtle bg-canvas text-ink-subtle">
            <tr>
              <th className="px-5 py-3.5">Học viên</th>
              <th className="px-5 py-3.5">Full Writing Quota</th>
              <th className="px-5 py-3.5">Full Speaking Quota</th>
              <th className="px-5 py-3.5">Band gần nhất</th>
              <th className="px-5 py-3.5">Cảnh báo 3-Strike</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {DEMO_ROSTER.map((s) => (
              <tr key={s.id} className="hover:bg-canvas/50">
                <td className="px-5 py-3.5">
                  <p className="font-semibold text-ink">{s.name}</p>
                  <p className="text-[11px] text-ink-subtle">{s.email}</p>
                </td>
                <td className="px-5 py-3.5 font-mono text-ink">
                  {s.writingRemaining} / {s.writingTotal}
                </td>
                <td className="px-5 py-3.5 font-mono text-ink">
                  {s.speakingRemaining} / {s.speakingTotal}
                </td>
                <td className="px-5 py-3.5 font-mono font-bold text-brand">
                  {s.latestBand.toFixed(1)}
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold",
                      s.violations >= 3
                        ? "bg-danger/15 text-danger"
                        : s.violations > 0
                        ? "bg-warning/15 text-warning"
                        : "bg-brand-soft text-brand"
                    )}
                  >
                    {s.violations > 0 && <ShieldAlert className="h-3 w-3" />}
                    {s.violations} / 3
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
