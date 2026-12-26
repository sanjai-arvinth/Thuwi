"use client";

import { AnimatePresence, motion } from "motion/react";
import { Pause, Play, Square, SkipForward, Coffee } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useIssues, useNow, useProjects, useTimerAction } from "@/hooks/data";
import { phaseLength, timerElapsed, useTimerControls } from "@/hooks/timer";
import { sfx } from "@/sfx/sound-engine";
import { cn, formatClock } from "@/lib/utils";

function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="-rotate-90">
      <circle cx="9" cy="9" r={r} fill="none" stroke="#2a2c36" strokeWidth="2" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        style={{ transition: "stroke-dashoffset 1s linear" }}
      />
    </svg>
  );
}

/** The persistent mini-timer in the top bar. Visible on every page while a timer exists. */
export function TimerPill() {
  const { timer, skew, pause, resume, stop } = useTimerControls();
  const { data: issues } = useIssues();
  const { data: projects } = useProjects();
  useNow(1000, !!timer?.segmentStartedAt);

  const issue = timer?.issueIds.length ? issues?.find((i) => i.id === timer.issueIds[0]) : null;
  const more = Math.max(0, (timer?.issueIds.length ?? 0) - 1);
  const project = timer?.projectId ? projects?.find((p) => p.id === timer.projectId) : null;
  const running = !!timer?.segmentStartedAt;
  const elapsed = timer ? timerElapsed(timer, skew) : 0;
  const isPomo = timer?.mode === "pomodoro";
  const len = timer && isPomo ? phaseLength(timer) : 0;
  const shown = isPomo ? Math.max(0, len - elapsed) : elapsed;
  const isBreak = timer?.phase === "break";
  // A shared session lives on the dashboard, where you can see and change all its issues.
  const href = more > 0 ? "/" : issue ? `/issue/${issue.identifier}` : project ? `/projects/${project.slug}` : "/";

  return (
    <AnimatePresence>
      {timer && (
        <motion.div
          layout
          initial={{ opacity: 0, y: -6, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className={cn(
            "flex h-7 items-center gap-2 rounded-full border pl-2 pr-1 text-xs",
            running
              ? isBreak
                ? "border-ok/30 bg-ok/10"
                : "animate-pulse-ring border-accent/40 bg-accent/10"
              : "border-line bg-surface-2",
          )}
        >
          {isPomo ? (
            <Ring pct={len ? Math.min(1, elapsed / len) : 0} color={isBreak ? "var(--color-ok)" : "var(--color-accent-2)"} />
          ) : (
            <span className="relative flex size-2">
              {running && <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-2 opacity-60" />}
              <span className={cn("relative inline-flex size-2 rounded-full", running ? "bg-accent-2" : "bg-faint")} />
            </span>
          )}
          <Link href={href} className="flex max-w-[220px] items-center gap-1.5 truncate text-fg-2 hover:text-fg">
            {isBreak ? (
              <span className="flex items-center gap-1 text-ok">
                <Coffee className="size-3" /> Break
              </span>
            ) : (
              <>
                {issue && <span className="font-mono text-2xs text-muted">{issue.identifier}</span>}
                <span className="truncate">{issue?.title ?? project?.name ?? "Focus"}</span>
                {more > 0 && <span className="shrink-0 rounded-full bg-white/10 px-1.5 font-mono text-[10px] text-fg-2">+{more}</span>}
              </>
            )}
          </Link>
          <span className={cn("font-mono text-xs tabular", running ? "text-fg" : "text-muted")}>{formatClock(shown)}</span>
          <div className="flex items-center">
            <button
              onClick={running ? pause : resume}
              className="flex size-5 items-center justify-center rounded-full text-fg-2 hover:bg-white/10 hover:text-fg"
              title={running ? "Pause (Space)" : "Resume (Space)"}
            >
              {running ? <Pause className="size-3" fill="currentColor" /> : <Play className="size-3" fill="currentColor" />}
            </button>
            {isBreak ? (
              <SkipBreak />
            ) : (
              <button
                onClick={stop}
                className="flex size-5 items-center justify-center rounded-full text-fg-2 hover:bg-white/10 hover:text-fg"
                title="Stop & log"
              >
                <Square className="size-2.5" fill="currentColor" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SkipBreak() {
  const { stop } = useTimerControls();
  return (
    <button
      onClick={stop}
      className="flex size-5 items-center justify-center rounded-full text-fg-2 hover:bg-white/10 hover:text-fg"
      title="End session"
    >
      <SkipForward className="size-3" />
    </button>
  );
}

/** Headless: completes pomodoro phases on time and mirrors the clock into the tab title. */
export function TimerController() {
  const { timer, skew } = useTimerControls();
  const action = useTimerAction();
  const fired = useRef<string | null>(null);
  useNow(1000, !!timer?.segmentStartedAt);

  const elapsed = timer ? timerElapsed(timer, skew) : 0;
  const phaseKey = timer ? `${timer.sessionStartedAt}:${timer.phase}` : null;

  useEffect(() => {
    if (!timer || timer.mode !== "pomodoro" || !timer.segmentStartedAt) return;
    if (elapsed >= phaseLength(timer) && fired.current !== phaseKey && !action.isPending) {
      fired.current = phaseKey;
      sfx().bell();
      action.mutate({ action: "complete_phase" });
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
        new Notification(timer.phase === "focus" ? "Focus round complete — take a break" : "Break over — back to it");
      }
    }
  }, [elapsed, timer, phaseKey, action]);

  useEffect(() => {
    const base = "Thuwi";
    if (!timer) {
      document.title = base;
      return;
    }
    const isPomo = timer.mode === "pomodoro";
    const shown = isPomo ? Math.max(0, phaseLength(timer) - elapsed) : elapsed;
    const icon = timer.segmentStartedAt ? (timer.phase === "break" ? "☕" : "●") : "❚❚";
    document.title = `${icon} ${formatClock(shown)} · ${base}`;
  }, [timer, elapsed]);

  return null;
}
