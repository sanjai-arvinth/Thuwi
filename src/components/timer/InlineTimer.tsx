"use client";

import { ChevronDown, Clock, Pause, Play, Plus, Square } from "lucide-react";
import { useState } from "react";
import { useManualTime, useNow, useSettings } from "@/hooks/data";
import { phaseLength, timerElapsed, useTimerControls } from "@/hooks/timer";
import { cn, formatClock, formatDuration } from "@/lib/utils";
import { Menu } from "../ui/Menu";

type Target = { issueId?: number; projectId?: number };

/** Compact tracker for list rows / board cards: total logged + play on hover, live clock when active. */
export function RowTimer({ target, totalSec, className }: { target: Target; totalSec: number; className?: string }) {
  const t = useTimerControls();
  const active = t.isFor(target) ? t.timer : null;
  const running = !!active?.segmentStartedAt;
  useNow(1000, running);
  const elapsed = active ? timerElapsed(active, t.skew) : 0;

  if (active) {
    return (
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          t.toggle(target);
        }}
        title={running ? "Pause (Space)" : "Resume (Space)"}
        className={cn(
          "flex h-5 items-center gap-1 rounded-full px-1.5 font-mono text-2xs tabular transition-colors",
          running ? "bg-accent/15 text-accent-2" : "bg-surface-3 text-muted",
          className,
        )}
      >
        {running ? <Pause className="size-2.5" fill="currentColor" /> : <Play className="size-2.5" fill="currentColor" />}
        {formatClock(active.mode === "pomodoro" ? Math.max(0, phaseLength(active) - elapsed) : elapsed)}
      </button>
    );
  }

  return (
    <span className={cn("group/timer relative flex h-5 items-center", className)}>
      <span className={cn("flex items-center gap-1 font-mono text-2xs text-faint tabular", totalSec === 0 && "opacity-0")}>
        <Clock className="size-3" />
        {formatDuration(totalSec)}
      </span>
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          t.start(target);
        }}
        title="Start timer (Space)"
        className="absolute right-0 flex size-5 items-center justify-center rounded-full bg-surface-3 text-fg-2 opacity-0 transition-opacity hover:bg-accent hover:text-white group-hover/row:opacity-100"
      >
        <Play className="size-2.5" fill="currentColor" />
      </button>
    </span>
  );
}

/** Header tracker for issue & project pages — Linear-style inline metadata. */
export function BarTimer({ target, totalSec, label }: { target: Target; totalSec: number; label?: string }) {
  const t = useTimerControls();
  const { data: settings } = useSettings();
  const manual = useManualTime();
  const [logOpen, setLogOpen] = useState(false);
  const [mins, setMins] = useState("30");
  const active = t.isFor(target) ? t.timer : null;
  const running = !!active?.segmentStartedAt;
  useNow(1000, running);
  const elapsed = active ? timerElapsed(active, t.skew) : 0;
  const isPomo = active?.mode === "pomodoro";
  const len = active && isPomo ? phaseLength(active) : 0;

  const presets = [
    { focusMin: settings?.pomodoroFocusMin ?? 25, breakMin: settings?.pomodoroBreakMin ?? 5 },
    { focusMin: 50, breakMin: 10 },
  ].filter((p, i, a) => a.findIndex((x) => x.focusMin === p.focusMin) === i);

  return (
    <div className="flex items-center gap-1.5">
      <div
        className={cn(
          "flex h-7 items-center gap-2 rounded-md border px-2 text-xs transition-colors",
          running ? "animate-pulse-ring border-accent/40 bg-accent/10" : "border-line bg-surface",
        )}
      >
        <Clock className={cn("size-3.5", running ? "text-accent-2" : "text-muted")} />
        {active ? (
          <span className="font-mono tabular text-fg">
            {formatClock(isPomo ? Math.max(0, len - elapsed) : elapsed)}
            {isPomo && (
              <span className="ml-1.5 text-2xs text-muted">
                {active.phase === "break" ? "break" : `focus ${active.focusMin}m`}
                {active.pomodorosCompleted > 0 && ` · ${active.pomodorosCompleted}🍅`}
              </span>
            )}
          </span>
        ) : (
          <span className="font-mono tabular text-fg-2" title={label ?? "Total time logged"}>
            {formatDuration(totalSec)}
          </span>
        )}
        {active && (
          <span className="font-mono text-2xs text-faint max-sm:hidden" title="Total logged">
            Σ {formatDuration(totalSec)}
          </span>
        )}
      </div>

      {active ? (
        <>
          <button
            onClick={() => t.toggle(target)}
            className="flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-xs text-fg-2 hover:text-fg"
            title="Space"
            aria-label={running ? "Pause" : "Resume"}
          >
            {running ? <Pause className="size-3" fill="currentColor" /> : <Play className="size-3" fill="currentColor" />}
            <span className="max-sm:hidden">{running ? "Pause" : "Resume"}</span>
          </button>
          <button
            onClick={t.stop}
            aria-label="Stop"
            className="flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-xs text-fg-2 hover:text-fg"
          >
            <Square className="size-2.5" fill="currentColor" /> <span className="max-sm:hidden">Stop</span>
          </button>
        </>
      ) : (
        <div className="flex">
          <button
            onClick={() => t.start(target)}
            className="flex h-7 items-center gap-1.5 rounded-l-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-[#6b77e0]"
            title="Start stopwatch (Space)"
          >
            <Play className="size-3" fill="currentColor" /> Start
          </button>
          <Menu
            align="end"
            width={200}
            items={[
              { key: "sw", label: "Stopwatch", hint: "∞" },
              ...presets.map((p) => ({ key: `p${p.focusMin}`, label: `Pomodoro ${p.focusMin}/${p.breakMin}`, hint: "🍅" })),
              { key: "log", label: "Log time manually…", icon: <Plus className="size-3.5" /> },
            ]}
            onSelect={(k) => {
              if (k === "sw") t.start(target);
              else if (k === "log") setLogOpen(true);
              else {
                const p = presets.find((x) => `p${x.focusMin}` === k)!;
                t.start(target, "pomodoro", p);
              }
            }}
            trigger={(p) => (
              <button
                {...p}
                className="flex h-7 items-center rounded-r-md border-l border-white/15 bg-accent px-1 text-white hover:bg-[#6b77e0]"
              >
                <ChevronDown className="size-3.5" />
              </button>
            )}
          />
        </div>
      )}

      {logOpen && (
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            const m = Number(mins);
            if (m > 0) manual.mutate({ ...target, minutes: m });
            setLogOpen(false);
          }}
        >
          <input
            autoFocus
            value={mins}
            onChange={(e) => setMins(e.target.value.replace(/[^\d]/g, ""))}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") setLogOpen(false);
            }}
            className="h-7 w-14 rounded-md border border-line bg-surface px-2 text-right font-mono text-xs text-fg outline-none focus:border-accent/60"
          />
          <span className="text-xs text-muted">min</span>
          <button className="h-7 rounded-md border border-line px-2 text-xs text-fg-2 hover:text-fg">Log</button>
        </form>
      )}
    </div>
  );
}
