import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { dayKey } from "@/lib/day";
import { FOCUS_GOLD_PER_MIN, FOCUS_XP_PER_MIN, POMODORO_BONUS_GOLD, POMODORO_BONUS_XP } from "@/lib/game";
import type { GameEvent, TimerDTO } from "@/lib/types";
import { checkStreak, getSettingsRow, grantReward, logActivity } from "./game";

const { activeTimer, timeEntries, issues } = schema;

/** Sessions shorter than this are discarded instead of logged. */
const MIN_LOG_SEC = 30;

function toDTO(t: typeof activeTimer.$inferSelect | undefined | null): TimerDTO | null {
  if (!t) return null;
  return {
    issueId: t.issueId,
    projectId: t.projectId,
    mode: t.mode as TimerDTO["mode"],
    phase: t.phase as TimerDTO["phase"],
    focusMin: t.focusMin,
    breakMin: t.breakMin,
    segmentStartedAt: t.segmentStartedAt,
    accumulatedSec: t.accumulatedSec,
    sessionStartedAt: t.sessionStartedAt,
    pomodorosCompleted: t.pomodorosCompleted,
  };
}

export function elapsedSec(t: Pick<TimerDTO, "accumulatedSec" | "segmentStartedAt">, now = Date.now()) {
  return t.accumulatedSec + (t.segmentStartedAt ? Math.max(0, Math.floor((now - t.segmentStartedAt) / 1000)) : 0);
}

async function current() {
  return db.query.activeTimer.findFirst({ where: eq(activeTimer.id, 1) });
}

export async function getTimer(): Promise<TimerDTO | null> {
  return toDTO(await current());
}

/** Write a time entry, award focus XP, log activity. */
export async function logTime(opts: {
  issueId: number | null;
  projectId: number | null;
  mode: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  pomodoro?: boolean;
  manual?: boolean;
}): Promise<GameEvent[]> {
  if (opts.durationSec < MIN_LOG_SEC) return [];
  await db.insert(timeEntries).values({
    issueId: opts.issueId,
    projectId: opts.projectId,
    mode: opts.mode,
    startedAt: opts.startedAt,
    endedAt: opts.endedAt,
    durationSec: opts.durationSec,
    day: dayKey(opts.startedAt),
  });
  const minutes = Math.floor(opts.durationSec / 60);
  const events: GameEvent[] = [];
  let xp = 0;
  if (minutes > 0 || opts.pomodoro) {
    const r = await grantReward({
      baseXp: minutes * FOCUS_XP_PER_MIN + (opts.pomodoro ? POMODORO_BONUS_XP : 0),
      baseGold: minutes * FOCUS_GOLD_PER_MIN + (opts.pomodoro ? POMODORO_BONUS_GOLD : 0),
      reason: opts.pomodoro ? "Pomodoro complete" : `Focused ${minutes}m`,
      canCrit: !!opts.pomodoro,
    });
    xp = r.xp;
    events.push(...r.events);
  }
  await logActivity({
    type: "time",
    issueId: opts.issueId,
    projectId: opts.projectId,
    payload: { durationSec: opts.durationSec, mode: opts.mode, xp, manual: !!opts.manual },
  });
  events.push(...(await checkStreak()));
  return events;
}

async function finalize(t: typeof activeTimer.$inferSelect, now: number): Promise<GameEvent[]> {
  if (t.phase !== "focus") return [];
  let sec = elapsedSec(t, now);
  if (t.mode === "pomodoro") sec = Math.min(sec, t.focusMin * 60);
  return logTime({
    issueId: t.issueId,
    projectId: t.projectId,
    mode: t.mode,
    startedAt: t.sessionStartedAt,
    endedAt: now,
    durationSec: sec,
  });
}

export type TimerAction =
  | { action: "start"; issueId?: number | null; projectId?: number | null; mode?: "stopwatch" | "pomodoro"; focusMin?: number; breakMin?: number }
  | { action: "pause" }
  | { action: "resume" }
  | { action: "stop" }
  | { action: "discard" }
  | { action: "complete_phase" };

export async function timerAction(a: TimerAction): Promise<{ timer: TimerDTO | null; events: GameEvent[] }> {
  const now = Date.now();
  const t = await current();
  const events: GameEvent[] = [];

  switch (a.action) {
    case "start": {
      if (t) {
        events.push(...(await finalize(t, now)));
        await db.delete(activeTimer).where(eq(activeTimer.id, 1));
      }
      let projectId = a.projectId ?? null;
      if (a.issueId) {
        const issue = await db.query.issues.findFirst({ where: eq(issues.id, a.issueId) });
        if (!issue) throw new Error("Issue not found");
        projectId = issue.projectId;
        // Starting work nudges a Todo/Backlog issue to In Progress, like Linear's auto-flow.
        if (issue.status === "todo" || issue.status === "backlog") {
          const { updateIssue } = await import("./issues");
          events.push(...(await updateIssue(issue.id, { status: "in_progress" })).events);
        }
      }
      const s = await getSettingsRow();
      await db.insert(activeTimer).values({
        id: 1,
        issueId: a.issueId ?? null,
        projectId,
        mode: a.mode ?? "stopwatch",
        phase: "focus",
        focusMin: a.focusMin ?? s.pomodoroFocusMin,
        breakMin: a.breakMin ?? s.pomodoroBreakMin,
        segmentStartedAt: now,
        accumulatedSec: 0,
        sessionStartedAt: now,
      });
      break;
    }
    case "pause": {
      if (t?.segmentStartedAt) {
        await db
          .update(activeTimer)
          .set({ accumulatedSec: elapsedSec(t, now), segmentStartedAt: null })
          .where(eq(activeTimer.id, 1));
      }
      break;
    }
    case "resume": {
      if (t && !t.segmentStartedAt) {
        await db
          .update(activeTimer)
          .set({ segmentStartedAt: now, ...(t.accumulatedSec === 0 ? { sessionStartedAt: now } : {}) })
          .where(eq(activeTimer.id, 1));
      }
      break;
    }
    case "stop": {
      if (t) {
        events.push(...(await finalize(t, now)));
        await db.delete(activeTimer).where(eq(activeTimer.id, 1));
      }
      break;
    }
    case "discard": {
      await db.delete(activeTimer).where(eq(activeTimer.id, 1));
      break;
    }
    case "complete_phase": {
      if (!t || t.mode !== "pomodoro") break;
      const phaseLen = (t.phase === "focus" ? t.focusMin : t.breakMin) * 60;
      // Idempotent: ignore early / duplicate completions (two tabs, retries).
      if (elapsedSec(t, now) < phaseLen - 2) break;
      if (t.phase === "focus") {
        events.push(
          ...(await logTime({
            issueId: t.issueId,
            projectId: t.projectId,
            mode: "pomodoro",
            startedAt: t.sessionStartedAt,
            endedAt: now,
            durationSec: phaseLen,
            pomodoro: true,
          })),
        );
        await db
          .update(activeTimer)
          .set({
            phase: "break",
            segmentStartedAt: now,
            accumulatedSec: 0,
            sessionStartedAt: now,
            pomodorosCompleted: t.pomodorosCompleted + 1,
          })
          .where(eq(activeTimer.id, 1));
      } else {
        // Break over → ready for the next focus round (paused until you hit play).
        await db
          .update(activeTimer)
          .set({ phase: "focus", segmentStartedAt: null, accumulatedSec: 0, sessionStartedAt: now })
          .where(eq(activeTimer.id, 1));
      }
      break;
    }
  }
  return { timer: await getTimer(), events };
}

/** Stop & log the running timer if it belongs to this issue (called when the issue is completed). */
export async function stopTimerForIssue(issueId: number): Promise<GameEvent[]> {
  const t = await current();
  if (!t || t.issueId !== issueId) return [];
  const events = await finalize(t, Date.now());
  await db.delete(activeTimer).where(eq(activeTimer.id, 1));
  return events;
}

export async function addManualTime(opts: { issueId?: number | null; projectId?: number | null; minutes: number }) {
  let projectId = opts.projectId ?? null;
  if (opts.issueId) {
    const issue = await db.query.issues.findFirst({ where: eq(issues.id, opts.issueId) });
    projectId = issue?.projectId ?? projectId;
  }
  const now = Date.now();
  const sec = Math.round(opts.minutes * 60);
  return logTime({
    issueId: opts.issueId ?? null,
    projectId,
    mode: "manual",
    startedAt: now - sec * 1000,
    endedAt: now,
    durationSec: sec,
    manual: true,
  });
}
