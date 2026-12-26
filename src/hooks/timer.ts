"use client";

import { useCallback } from "react";
import { sfx } from "@/sfx/sound-engine";
import type { TimerDTO } from "@/lib/types";
import { useSettings, useTimer, useTimerAction } from "./data";

export function timerElapsed(t: TimerDTO, skew = 0) {
  const now = Date.now() + skew;
  return t.accumulatedSec + (t.segmentStartedAt ? Math.max(0, Math.floor((now - t.segmentStartedAt) / 1000)) : 0);
}

export function phaseLength(t: TimerDTO) {
  return (t.phase === "focus" ? t.focusMin : t.breakMin) * 60;
}

/** Shared timer controls with sounds — used by the pill, inline trackers, palette and hotkeys. */
export function useTimerControls() {
  const { data } = useTimer();
  const { data: settings } = useSettings();
  const action = useTimerAction();
  const timer = data?.timer ?? null;

  const start = useCallback(
    (
      target: { issueId?: number | null; issueIds?: number[]; projectId?: number | null; note?: string },
      mode: "stopwatch" | "pomodoro" = "stopwatch",
      preset?: { focusMin: number; breakMin: number },
    ) => {
      sfx().chimeStart();
      action.mutate({
        action: "start",
        issueId: target.issueId ?? null,
        issueIds: target.issueIds,
        note: target.note,
        projectId: target.projectId ?? null,
        mode,
        focusMin: preset?.focusMin ?? settings?.pomodoroFocusMin ?? 25,
        breakMin: preset?.breakMin ?? settings?.pomodoroBreakMin ?? 5,
      });
    },
    [action, settings],
  );

  const pause = useCallback(() => {
    sfx().chimePause();
    action.mutate({ action: "pause" });
  }, [action]);

  const resume = useCallback(() => {
    sfx().chimeStart();
    action.mutate({ action: "resume" });
  }, [action]);

  const stop = useCallback(() => {
    sfx().chimePause();
    action.mutate({ action: "stop" });
  }, [action]);

  const discard = useCallback(() => {
    sfx().uncheck();
    action.mutate({ action: "discard" });
  }, [action]);

  /** Change which issues the running session counts for (time so far goes to the old set). */
  const setIssues = useCallback(
    (issueIds: number[]) => {
      sfx().click();
      action.mutate({ action: "set_issues", issueIds });
    },
    [action],
  );

  const setNote = useCallback((note: string) => action.mutate({ action: "set_note", note }), [action]);

  const isFor = useCallback(
    (target: { issueId?: number | null; projectId?: number | null }) => {
      if (!timer) return false;
      if (target.issueId) return timer.issueIds.includes(target.issueId);
      return timer.issueIds.length === 0 && timer.projectId === (target.projectId ?? null);
    },
    [timer],
  );

  /** Space-bar semantics: pause/resume if it's this target's timer, otherwise switch to it. */
  const toggle = useCallback(
    (target?: { issueId?: number | null; projectId?: number | null }) => {
      if (!target || (!target.issueId && !target.projectId)) {
        if (!timer) return;
        return timer.segmentStartedAt ? pause() : resume();
      }
      if (isFor(target)) return timer!.segmentStartedAt ? pause() : resume();
      start(target);
    },
    [timer, isFor, pause, resume, start],
  );

  return { timer, skew: data?.skew ?? 0, start, pause, resume, stop, discard, toggle, isFor, setIssues, setNote, pending: action.isPending };
}
