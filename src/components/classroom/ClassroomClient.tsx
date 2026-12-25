"use client";

import React, { useState } from "react";
import Link from "next/link";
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

export interface ClassroomStudentRow {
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

export interface ClassroomWorkspaceData {
  orgName: string;
  inviteCode: string;
  seatLimit: number;
  seatsUsed: number;
  roster: ClassroomStudentRow[];
}

export function ClassroomClient({
  classroom,
  availableExams,
}: {
  classroom: ClassroomWorkspaceData | null;
  availableExams: { slug: string; title: string }[];
}) {
  const { locale } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [selectedExam, setSelectedExam] = useState(
    availableExams[0]?.slug ?? "academic-mock-01"
  );
  const [assignedMsg, setAssignedMsg] = useState<string | null>(null);

  if (!classroom) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Building2 className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-ink">
          {locale === "vi"
            ? "Bạn chưa có Không gian Lớp học B2B (Classroom)"
            : "No B2B Classroom Workspace Found"}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {locale === "vi"
            ? "Khi bạn đăng ký gói Classroom (tối thiểu 20 học sinh), hệ thống sẽ tự động khởi tạo Tổ chức, Mã mời học viên và Dashboard giáo viên tại đây."
            : "Purchase the Classroom plan (min 20 students) to automatically provision your Organization, Invite Links, and Teacher Dashboard."}
        </p>
        <Link
          href="/#pricing"
          className="mt-7 inline-flex h-11 items-center justify-center rounded-xl bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover"
        >
          {locale === "vi" ? "Xem gói Classroom B2B" : "View Classroom Plan"}
        </Link>
      </div>
    );
  }

  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/signup?invite=${classroom.inviteCode}`
      : `https://greenielts.vercel.app/signup?invite=${classroom.inviteCode}`;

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
    const rows = classroom.roster.map((s) => [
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
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 md:flex-row md:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 font-mono text-[11px] font-semibold text-brand">
            <Building2 className="h-3.5 w-3.5" />
            B2B CLASSROOM WORKSPACE
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">
            {classroom.orgName}
          </h1>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-surface p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">
              {locale === "vi" ? "Ghế học viên đang dùng" : "Seat Allocation"}
            </span>
            <Users className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink">
            {classroom.seatsUsed} / {classroom.seatLimit}{" "}
            <span className="text-xs font-normal text-ink-subtle">seats</span>
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-brand"
              style={{
                width: `${Math.min(100, Math.round((classroom.seatsUsed / Math.max(1, classroom.seatLimit)) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-6">
          <p className="text-xs font-semibold text-ink-muted">
            {locale === "vi"
              ? "Mã mời & Link tham gia lớp"
              : "Student Invite Code & Link"}
          </p>
          <p className="mt-2 font-mono text-lg font-bold text-brand">
            {classroom.inviteCode}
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
                  ? `Đã giao đề "${selectedExam}" cho lớp!`
                  : `Assigned "${selectedExam}" to class!`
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
            {classroom.roster.map((s) => (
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
                  {s.latestBand > 0 ? s.latestBand.toFixed(1) : "—"}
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
