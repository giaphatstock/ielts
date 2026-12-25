"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ViolationType } from "@/types/database";

interface UseExamProctorOptions {
  enabled: boolean;
  attemptId: string;
  suppressBlur?: boolean;
  onAutoSubmitViolation: () => void;
}

export interface ProctorState {
  isFullscreen: boolean;
  hasStartedFullscreen: boolean;
  strikes: number;
  showWarningOverlay: boolean;
  lastViolation: ViolationType | null;
  isLocked: boolean;
  enterFullscreen: () => Promise<void>;
  dismissWarningAndResume: () => Promise<void>;
}

const BLUR_GRACE_MS = 2500;
const MAX_STRIKES = 3;

function playWarningChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // Ignore audio context restriction
  }
}

export function useExamProctor({
  enabled,
  attemptId,
  suppressBlur = false,
  onAutoSubmitViolation,
}: UseExamProctorOptions): ProctorState {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasStartedFullscreen, setHasStartedFullscreen] = useState(false);
  const [strikes, setStrikes] = useState(0);
  const [showWarningOverlay, setShowWarningOverlay] = useState(false);
  const [lastViolation, setLastViolation] = useState<ViolationType | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const strikesRef = useRef(0);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStrikeAtRef = useRef(0);

  const recordStrike = useCallback(
    (type: ViolationType) => {
      if (!enabled || !hasStartedFullscreen || isLocked) return;

      // Prevent duplicate simultaneous events (e.g. blur + visibilitychange firing together)
      const now = Date.now();
      if (now - lastStrikeAtRef.current < 1200) return;
      lastStrikeAtRef.current = now;

      const nextStrike = Math.min(MAX_STRIKES, strikesRef.current + 1);
      strikesRef.current = nextStrike;
      setStrikes(nextStrike);
      setLastViolation(type);
      setShowWarningOverlay(true);
      playWarningChime();

      // Fire-and-forget server violation log
      fetch(`/api/attempts/${encodeURIComponent(attemptId)}/violation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          violation_type: type,
          strike_number: nextStrike,
        }),
      }).catch(() => {});

      if (nextStrike >= MAX_STRIKES) {
        setIsLocked(true);
        onAutoSubmitViolation();
      }
    },
    [attemptId, enabled, hasStartedFullscreen, isLocked, onAutoSubmitViolation]
  );

  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreen(true);
      setHasStartedFullscreen(true);
      setShowWarningOverlay(false);
    } catch {
      // Fallback if browser blocks fullscreen in embedded preview
      setHasStartedFullscreen(true);
      setShowWarningOverlay(false);
    }
  }, []);

  const dismissWarningAndResume = useCallback(async () => {
    if (strikesRef.current >= MAX_STRIKES) return;
    await enterFullscreen();
  }, [enterFullscreen]);

  useEffect(() => {
    if (!enabled || !hasStartedFullscreen || isLocked) return;

    const handleFullscreenChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs) {
        recordStrike("exit_fullscreen");
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordStrike("tab_switch");
      }
    };

    const handleBlur = () => {
      if (suppressBlur) return;
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      blurTimerRef.current = setTimeout(() => {
        if (!document.hasFocus() && !suppressBlur) {
          recordStrike("window_blur");
        }
      }, BLUR_GRACE_MS);
    };

    const handleFocus = () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-allow-highlight-menu='true']")) return;
      e.preventDefault();
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [enabled, hasStartedFullscreen, isLocked, recordStrike, suppressBlur]);

  return {
    isFullscreen,
    hasStartedFullscreen,
    strikes,
    showWarningOverlay,
    lastViolation,
    isLocked,
    enterFullscreen,
    dismissWarningAndResume,
  };
}
