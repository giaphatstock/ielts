"use client";

import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type ExaminerState = "idle" | "speaking" | "listening" | "thinking";

interface ExaminerAvatarProps {
  state: ExaminerState;
  /** Real-time amplitude 0..1 driven by Web Audio AnalyserNode or TTS cadence */
  mouthOpenLevel: number;
  examinerName?: string;
  subtitle?: string;
  customVideoUrl?: string;
}

export function ExaminerAvatar({
  state,
  mouthOpenLevel,
  examinerName = "Dr. Charlotte Bennett",
  subtitle = "Senior IELTS Speaking Examiner · British English",
  customVideoUrl,
}: ExaminerAvatarProps) {
  const [blinking, setBlinking] = useState(false);

  // Natural periodic eye blinking every 3.2 - 5.5s
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleBlink = () => {
      const delay = 3200 + Math.random() * 2300;
      timeoutId = setTimeout(() => {
        setBlinking(true);
        setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };
    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, []);

  const clampedOpen = Math.max(0, Math.min(1, mouthOpenLevel));
  // Mouth vertical opening in SVG units (2.5 closed -> 18 wide open)
  const mouthRy = state === "speaking" ? 2.5 + clampedOpen * 14 : 2.2;
  const mouthRx = state === "speaking" ? 13 + clampedOpen * 4 : 13;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-border-subtle bg-gradient-to-b from-[#0f1f1a] via-[#132922] to-[#0b1512] shadow-sm">
      {/* Optional pluggable external video stream (MuseTalk / Simli / HeyGen adapter) */}
      {customVideoUrl ? (
        <video
          src={customVideoUrl}
          autoPlay
          playsInline
          loop={state !== "speaking"}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="relative flex h-full w-full items-center justify-center">
          {/* Studio soft key-light backdrop */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(16,185,129,0.18),transparent_62%)]" />

          {/* Illustrated Studio Examiner Portrait (Zero GPU Cost, Real-Time Viseme Sync) */}
          <svg
            viewBox="0 0 360 280"
            className={cn(
              "h-[88%] w-auto transition-transform duration-700",
              state === "listening" && "animate-[pulse_3.5s_ease-in-out_infinite]"
            )}
            aria-label="AI IELTS Examiner Avatar"
          >
            {/* Shoulders / Emerald Blazer */}
            <path
              d="M 75 280 C 82 225, 118 205, 180 205 C 242 205, 278 225, 285 280 Z"
              fill="#065f46"
            />
            <path
              d="M 152 206 L 180 245 L 208 206 Z"
              fill="#f8faf9"
            />

            {/* Neck */}
            <rect x="160" y="172" width="40" height="40" rx="14" fill="#e8c3a5" />

            {/* Hair Back */}
            <ellipse cx="180" cy="116" rx="68" ry="76" fill="#2b211b" />

            {/* Face */}
            <ellipse cx="180" cy="122" rx="54" ry="64" fill="#f3cfb3" />

            {/* Hair Front Waves */}
            <path
              d="M 124 104 C 128 58, 232 58, 236 104 C 218 82, 195 78, 180 82 C 162 78, 140 84, 124 104 Z"
              fill="#2b211b"
            />

            {/* Eyebrows */}
            <path
              d="M 145 103 Q 158 98 170 102"
              stroke="#3b2c23"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 190 102 Q 202 98 215 103"
              stroke="#3b2c23"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />

            {/* Eyes (with natural blinking) */}
            {blinking ? (
              <>
                <line x1="149" y1="117" x2="167" y2="117" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />
                <line x1="193" y1="117" x2="211" y2="117" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="158" cy="117" rx="6.5" ry="6" fill="#ffffff" />
                <circle cx="158" cy="117" r="3.4" fill="#1e293b" />
                <circle cx="159.3" cy="115.6" r="1.1" fill="#ffffff" />

                <ellipse cx="202" cy="117" rx="6.5" ry="6" fill="#ffffff" />
                <circle cx="202" cy="117" r="3.4" fill="#1e293b" />
                <circle cx="203.3" cy="115.6" r="1.1" fill="#ffffff" />
              </>
            )}

            {/* Glasses (Editorial Academic Look) */}
            <rect
              x="141"
              y="107"
              width="34"
              height="20"
              rx="6"
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.8"
              opacity="0.75"
            />
            <rect
              x="185"
              y="107"
              width="34"
              height="20"
              rx="6"
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.8"
              opacity="0.75"
            />
            <line x1="175" y1="117" x2="185" y2="117" stroke="#0f172a" strokeWidth="1.8" opacity="0.75" />

            {/* Nose */}
            <path
              d="M 180 118 Q 176 134 182 138"
              stroke="#c99e7e"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />

            {/* Real-Time Lip-Sync Mouth */}
            {state === "speaking" ? (
              <g>
                <ellipse
                  cx="180"
                  cy="155"
                  rx={mouthRx}
                  ry={mouthRy}
                  fill="#7f1d1d"
                  stroke="#b95858"
                  strokeWidth="2"
                />
                {mouthRy > 5 && (
                  <rect
                    x={180 - mouthRx * 0.65}
                    y={155 - mouthRy + 1.5}
                    width={mouthRx * 1.3}
                    height="3.2"
                    rx="1.5"
                    fill="#ffffff"
                    opacity="0.92"
                  />
                )}
              </g>
            ) : (
              <path
                d={
                  state === "listening"
                    ? "M 167 154 Q 180 162 193 154"
                    : "M 168 155 Q 180 160 192 155"
                }
                stroke="#b95858"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </svg>
        </div>
      )}

      {/* Top-Left Live Status Pill */}
      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 backdrop-blur-md">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            state === "speaking" && "bg-emerald-400 animate-pulse",
            state === "listening" && "bg-amber-400 animate-pulse",
            state === "thinking" && "bg-sky-400 animate-ping",
            state === "idle" && "bg-slate-400"
          )}
        />
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-white">
          {state === "speaking" && "Examiner Speaking"}
          {state === "listening" && "Examiner Listening"}
          {state === "thinking" && "Examiner Preparing"}
          {state === "idle" && "Studio Ready"}
        </span>
      </div>

      {/* Bottom Examiner Nameplate */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-5 pb-4 pt-10">
        <p className="font-display text-sm font-semibold text-white">
          {examinerName}
        </p>
        <p className="text-xs text-white/70">{subtitle}</p>
      </div>
    </div>
  );
}
