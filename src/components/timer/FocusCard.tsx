"use client";

import { AnimatePresence, motion } from "motion/react";
import { Coffee, Pause, Play, Plus, SkipForward, Square, Trash, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IssuePicker } from "@/components/issues/pickers";
import { StatusIcon } from "@/components/issues/icons";
import { useIssues, useNow, useProjects, useSettings } from "@/hooks/data";
import { phaseLength, timerElapsed, useTimerControls } from "@/hooks/timer";
import { cn, formatClock, formatDuration } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";

type Mode = { key: string; label: string; mode: "stopwatch" | "pomodoro"; focusMin?: number; breakMin?: number };

/**
 * The dashboard's focus timer: pick what you're working on (one issue, several, or none),
 * start, pause, resume, stop. Several issues share the session's time evenly.
 */
export function FocusCard() {
  const t = useTimerControls();
  const { data: issues = [] } = useIssues();
  const { data: projects = [] } = useProjects();
  const { data: settings } = useSettings();
  const timer = t.timer;
  const running = !!timer?.segmentStartedAt;
  useNow(1000, running);

  const modes: Mode[] = [
    { key: "sw", label: "Stopwatch", mode: "stopwatch" },
    { key: "p1", label: `${settings?.pomodoroFocusMin ?? 25}/${settings?.pomodoroBreakMin ?? 5}`, mode: "pomodoro", focusMin: settings?.pomodoroFocusMin ?? 25, breakMin: settings?.pomodoroBreakMin ?? 5 },
    { key: "p2", label: "50/10", mode: "pomodoro", focusMin: 50, breakMin: 10 },
  ].filter((m, i, a) => a.findIndex((x) => x.label === m.label) === i) as Mode[];

  // Idle-state choices (a running timer uses its own).
  const [sel, setSel] = useState<number[]>([]);
  const [modeKey, setModeKey] = useState("sw");
  const [note, setNote] = useState("");
  const timerNote = timer?.note ?? "";
  useEffect(() => setNote(timerNote), [timerNote]);

  const ids = timer ? timer.issueIds : sel;
  const chosen = ids.map((id) => issues.find((i) => i.id === id)).filter((i): i is NonNullable<typeof i> => !!i);
  const changeIds = (next: number[]) => (timer ? t.setIssues(next) : (sfx().click(), setSel(next)));

  const elapsed = timer ? timerElapsed(timer, t.skew) : 0;
  const isPomo = timer?.mode === "pomodoro";
  const isBreak = timer?.phase === "break";
  const len = timer && isPomo ? phaseLength(timer) : 0;
  const shown = timer ? (isPomo ? Math.max(0, len - elapsed) : elapsed) : 0;
  const mode = modes.find((m) => m.key === modeKey) ?? modes[0];

  const start = () => {
    t.start({ issueIds: sel, note }, mode.mode, mode.mode === "pomodoro" ? { focusMin: mode.focusMin!, breakMin: mode.breakMin! } : undefined);
    setSel([]);
  };

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-xl border bg-surface p-4 transition-colors",
        running ? (isBreak ? "border-ok/30" : "border-accent/40") : "border-line",
      )}
    >
      {running && !isBreak && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-accent/[0.07] via-transparent to-transparent"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        />
      )}
      <div className="relative mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-medium text-fg">Focus timer</h2>
        {!timer ? (
          <div className="flex rounded-md border border-line p-0.5" role="radiogroup" aria-label="Timer mode">
            {modes.map((m) => (
              <button
                key={m.key}
                role="radio"
                aria-checked={modeKey === m.key}
                onClick={() => {
                  sfx().click();
                  setModeKey(m.key);
                }}
                className={cn("h-6 rounded px-2 text-2xs", modeKey === m.key ? "bg-surface-3 text-fg" : "text-muted hover:text-fg-2")}
              >
                {m.mode === "pomodoro" ? `🍅 ${m.label}` : m.label}
              </button>
            ))}
          </div>
        ) : (
          <span className={cn("flex items-center gap-1.5 text-2xs", isBreak ? "text-ok" : running ? "text-accent-2" : "text-muted")}>
            {isBreak ? <Coffee className="size-3" /> : <span className={cn("size-1.5 rounded-full", running ? "animate-pulse bg-accent-2" : "bg-faint")} />}
            {isBreak ? "Break" : running ? "Focusing" : "Paused"}
            {isPomo && ` · ${timer.focusMin}/${timer.breakMin}`}
            {isPomo && timer.pomodorosCompleted > 0 && ` · ${timer.pomodorosCompleted}🍅`}
          </span>
        )}
      </div>

      <div className="relative grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,auto)_minmax(0,1fr)] sm:gap-6">
        {/* Clock + controls */}
        <div className="flex flex-col items-start gap-3 sm:min-w-56">
          <div className={cn("font-mono text-5xl font-semibold tabular leading-none tracking-tight max-sm:text-4xl", timer ? "text-fg" : "text-faint")}>
            {timer ? formatClock(shown) : mode.mode === "pomodoro" ? formatClock((mode.focusMin ?? 25) * 60) : "00:00"}
          </div>
          {isPomo && timer && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-surface-3">
              <motion.div
                className={cn("h-full rounded-full", isBreak ? "bg-ok" : "bg-accent-2")}
                initial={false}
                animate={{ width: `${len ? Math.min(100, (elapsed / len) * 100) : 0}%` }}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {!timer ? (
              <button
                onClick={start}
                className="flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white shadow-[0_0_0_1px_rgba(255,255,255,0.08)_inset] hover:bg-[#6b77e0]"
              >
                <Play className="size-4" fill="currentColor" /> Start focus
              </button>
            ) : (
              <>
                <button
                  onClick={running ? t.pause : t.resume}
                  className={cn(
                    "flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium",
                    running ? "border border-line bg-surface-2 text-fg hover:bg-surface-3" : "bg-accent text-white hover:bg-[#6b77e0]",
                  )}
                >
                  {running ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4" fill="currentColor" />}
                  {running ? "Pause" : "Resume"}
                </button>
                <button
                  onClick={t.stop}
                  className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 text-sm text-fg-2 hover:bg-surface-3 hover:text-fg"
                  title={isBreak ? "End the session" : "Stop and log the time"}
                >
                  {isBreak ? <SkipForward className="size-4" /> : <Square className="size-3.5" fill="currentColor" />}
                  {isBreak ? "End" : "Stop & log"}
                </button>
                {!isBreak && (
                  <button
                    onClick={() => {
                      if (elapsed < 60 || confirm(`Discard this session? ${formatDuration(Math.max(0, elapsed - timer.loggedSec))} won't be logged.`)) t.discard();
                    }}
                    className="flex size-9 items-center justify-center rounded-lg text-faint hover:bg-hp/10 hover:text-hp"
                    title="Discard (don't log)"
                    aria-label="Discard session"
                  >
                    <Trash className="size-4" />
                  </button>
                )}
              </>
            )}
          </div>
          {timer && timer.loggedSec > 0 && (
            <div className="text-2xs text-faint">{formatDuration(timer.loggedSec)} already logged to earlier issues this round</div>
          )}
        </div>

        {/* What it's for */}
        <div className="min-w-0 space-y-2.5">
          <div className="flex items-center justify-between text-2xs text-faint">
            <span>Working on</span>
            {chosen.length > 1 && <span>time is split evenly between {chosen.length} issues</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <AnimatePresence initial={false}>
              {chosen.map((i) => {
                const p = projects.find((x) => x.id === i.projectId);
                return (
                  <motion.span
                    key={i.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex h-7 max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-2 pl-2 pr-1 text-xs"
                  >
                    <StatusIcon status={i.status} size={12} />
                    <Link href={`/issue/${i.identifier}`} className="flex min-w-0 items-center gap-1.5 text-fg-2 hover:text-fg">
                      <span className="shrink-0 font-mono text-2xs text-faint">{i.identifier}</span>
                      <span className="truncate">{i.title}</span>
                    </Link>
                    {p && <span className="shrink-0 text-2xs" style={{ color: p.color }}>{p.icon}</span>}
                    <button
                      onClick={() => changeIds(ids.filter((x) => x !== i.id))}
                      className="flex size-5 shrink-0 items-center justify-center rounded-full text-faint hover:bg-white/10 hover:text-fg"
                      aria-label={`Remove ${i.identifier}`}
                    >
                      <X className="size-3" />
                    </button>
                  </motion.span>
                );
              })}
            </AnimatePresence>
            <IssuePicker
              multi
              issues={issues}
              projects={projects}
              value={ids}
              onChange={changeIds}
              placeholder="Pick issues for this session…"
              trigger={(p) => (
                <button
                  {...p}
                  className="flex h-7 items-center gap-1.5 rounded-full border border-dashed border-line px-2.5 text-xs text-muted hover:border-[#2e303a] hover:text-fg-2"
                >
                  <Plus className="size-3.5" /> {chosen.length ? "Add issue" : "Choose issues (optional)"}
                </button>
              )}
            />
          </div>
          <textarea
            // Some browsers (Edge text prediction) touch textarea styles before hydration.
            suppressHydrationWarning
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => timer && note !== timer.note && t.setNote(note)}
            onKeyDown={(e) => e.stopPropagation()}
            rows={1}
            maxLength={2000}
            placeholder={chosen.length ? "Session note — what exactly are you doing? (saved with the time)" : "No issue? Note what this session is for (optional)"}
            className="block w-full resize-none rounded-md border border-line bg-surface-2/50 px-2.5 py-1.5 text-xs text-fg outline-none placeholder:text-faint focus:border-accent/50"
          />
          {!timer && chosen.length === 0 && (
            <p className="text-2xs text-faint">Without an issue the time still counts towards today&apos;s goal and streak.</p>
          )}
        </div>
      </div>
    </section>
  );
}
