import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { dayKey } from "@/lib/day";
import { FOCUS_GOLD_PER_MIN, FOCUS_XP_PER_MIN, POMODORO_BONUS_GOLD, POMODORO_BONUS_XP } from "@/lib/game";
import type { GameEvent, TimerDTO } from "@/lib/types";
import { checkStreak, getSettingsRow, grantReward, logActivity } from "./game";

const { activeTimer, timeEntries, issues } = schema;

/** Sessions shorter than this are discarded instead of logged. */
const MIN_LOG_SEC = 30;

type Row = typeof activeTimer.$inferSelect;

/** The session's issues (older rows only have `issueId`). */
function idsOf(t: Pick<Row, "issueId" | "issueIds">): number[] {
  const ids = Array.isArray(t.issueIds) ? t.issueIds.filter((x) => Number.isInteger(x)) : [];
  return ids.length ? ids : t.issueId ? [t.issueId] : [];
}

function toDTO(t: Row | undefined | null): TimerDTO | null {
  if (!t) return null;
  return {
    issueId: t.issueId,
    issueIds: idsOf(t),
    projectId: t.projectId,
    mode: t.mode as TimerDTO["mode"],
    phase: t.phase as TimerDTO["phase"],
    focusMin: t.focusMin,
    breakMin: t.breakMin,
    segmentStartedAt: t.segmentStartedAt,
    accumulatedSec: t.accumulatedSec,
    sessionStartedAt: t.sessionStartedAt,
    pomodorosCompleted: t.pomodorosCompleted,
    loggedSec: t.loggedSec,
    note: t.note,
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

/**
 * Write time entries, award focus XP once, log activity.
 * With several issues the time is split evenly between them (the first gets any remainder),
 * so your daily total stays honest.
 */
export async function logTime(opts: {
  issueId?: number | null;
  issueIds?: number[];
  projectId: number | null;
  mode: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  pomodoro?: boolean;
  manual?: boolean;
  note?: string;
}): Promise<GameEvent[]> {
  if (opts.durationSec < MIN_LOG_SEC) return [];
  const ids = opts.issueIds?.length ? opts.issueIds : opts.issueId ? [opts.issueId] : [];
  const rows = ids.length
    ? await db.select({ id: issues.id, projectId: issues.projectId }).from(issues).where(inArray(issues.id, ids))
    : [];
  const targets = ids.filter((id) => rows.some((r) => r.id === id));
  const note = opts.note?.trim() ?? "";
  const day = dayKey(opts.startedAt);
  const n = Math.max(1, targets.length);
  const base = Math.floor(opts.durationSec / n);
  const shares = targets.length
    ? targets.map((id, i) => ({
        issueId: id as number | null,
        projectId: rows.find((r) => r.id === id)!.projectId as number | null,
        sec: base + (i === 0 ? opts.durationSec - base * n : 0),
      }))
    : [{ issueId: null, projectId: opts.projectId, sec: opts.durationSec }];

  await db.insert(timeEntries).values(
    shares.map((x) => ({
      issueId: x.issueId,
      projectId: x.projectId,
      mode: opts.mode,
      startedAt: opts.startedAt,
      endedAt: opts.endedAt,
      durationSec: x.sec,
      day,
      note,
    })),
  );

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
  for (const [i, x] of shares.entries()) {
    await logActivity({
      type: "time",
      issueId: x.issueId,
      projectId: x.projectId,
      body: note,
      payload: {
        durationSec: x.sec,
        mode: opts.mode,
        // XP is earned once per session — shown on the first entry only.
        xp: i === 0 ? xp : 0,
        manual: !!opts.manual,
        ...(shares.length > 1 ? { sessionSec: opts.durationSec, split: shares.length } : {}),
      },
    });
  }
  events.push(...(await checkStreak()));
  return events;
}

/** Focus seconds of the current phase not yet logged. */
function unloggedSec(t: Row, now: number) {
  let sec = elapsedSec(t, now);
  if (t.mode === "pomodoro") sec = Math.min(sec, t.focusMin * 60);
  return Math.max(0, sec - t.loggedSec);
}

async function finalize(t: Row, now: number): Promise<GameEvent[]> {
  if (t.phase !== "focus") return [];
  return logTime({
    issueIds: idsOf(t),
    projectId: t.projectId,
    mode: t.mode,
    startedAt: t.sessionStartedAt,
    endedAt: now,
    durationSec: unloggedSec(t, now),
    note: t.note,
  });
}

/**
 * Log the time so far to the current issues and keep the clock running — used when the
 * session's issue set changes, so each issue gets exactly the time spent on it.
 */
async function checkpoint(t: Row, now: number): Promise<{ events: GameEvent[]; loggedSec: number }> {
  const sec = unloggedSec(t, now);
  if (t.phase !== "focus" || sec < MIN_LOG_SEC) return { events: [], loggedSec: t.loggedSec };
  const events = await finalize(t, now);
  return { events, loggedSec: t.loggedSec + sec };
}

/** Starting work nudges Todo/Backlog issues to In Progress, like Linear's auto-flow. */
async function nudgeInProgress(ids: number[]): Promise<GameEvent[]> {
  if (!ids.length) return [];
  const rows = await db.select().from(issues).where(inArray(issues.id, ids));
  if (rows.length !== ids.length) throw new Error("Issue not found");
  const events: GameEvent[] = [];
  const { updateIssue } = await import("./issues");
  for (const r of rows) {
    if (r.status === "todo" || r.status === "backlog") events.push(...(await updateIssue(r.id, { status: "in_progress" })).events);
  }
  return events;
}

export type TimerAction =
  | {
      action: "start";
      issueId?: number | null;
      issueIds?: number[];
      projectId?: number | null;
      mode?: "stopwatch" | "pomodoro";
      focusMin?: number;
      breakMin?: number;
      note?: string;
    }
  | { action: "set_issues"; issueIds: number[] }
  | { action: "set_note"; note: string }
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
      const ids = [...new Set(a.issueIds?.length ? a.issueIds : a.issueId ? [a.issueId] : [])];
      events.push(...(await nudgeInProgress(ids)));
      let projectId = a.projectId ?? null;
      if (ids.length) {
        const first = await db.query.issues.findFirst({ where: eq(issues.id, ids[0]) });
        projectId = first?.projectId ?? projectId;
      }
      const s = await getSettingsRow();
      await db.insert(activeTimer).values({
        id: 1,
        issueId: ids[0] ?? null,
        issueIds: ids,
        projectId,
        mode: a.mode ?? "stopwatch",
        phase: "focus",
        focusMin: a.focusMin ?? s.pomodoroFocusMin,
        breakMin: a.breakMin ?? s.pomodoroBreakMin,
        segmentStartedAt: now,
        accumulatedSec: 0,
        sessionStartedAt: now,
        loggedSec: 0,
        note: a.note?.trim() ?? "",
      });
      break;
    }
    case "set_issues": {
      if (!t) break;
      const ids = [...new Set(a.issueIds)];
      const cur = idsOf(t);
      if (ids.length === cur.length && ids.every((x, i) => x === cur[i])) break;
      const added = ids.filter((x) => !cur.includes(x));
      events.push(...(await nudgeInProgress(added)));
      const cp = await checkpoint(t, now);
      events.push(...cp.events);
      let projectId = t.projectId;
      if (ids.length) {
        const first = await db.query.issues.findFirst({ where: eq(issues.id, ids[0]) });
        projectId = first?.projectId ?? projectId;
      }
      await db
        .update(activeTimer)
        .set({ issueIds: ids, issueId: ids[0] ?? null, projectId, loggedSec: cp.loggedSec })
        .where(eq(activeTimer.id, 1));
      break;
    }
    case "set_note": {
      if (t) await db.update(activeTimer).set({ note: a.note.slice(0, 2000) }).where(eq(activeTimer.id, 1));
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
            issueIds: idsOf(t),
            projectId: t.projectId,
            mode: "pomodoro",
            startedAt: t.sessionStartedAt,
            endedAt: now,
            durationSec: Math.max(0, phaseLen - t.loggedSec),
            pomodoro: true,
            note: t.note,
          })),
        );
        await db
          .update(activeTimer)
          .set({
            phase: "break",
            segmentStartedAt: now,
            accumulatedSec: 0,
            sessionStartedAt: now,
            loggedSec: 0,
            pomodorosCompleted: t.pomodorosCompleted + 1,
          })
          .where(eq(activeTimer.id, 1));
      } else {
        // Break over → ready for the next focus round (paused until you hit play).
        await db
          .update(activeTimer)
          .set({ phase: "focus", segmentStartedAt: null, accumulatedSec: 0, sessionStartedAt: now, loggedSec: 0 })
          .where(eq(activeTimer.id, 1));
      }
      break;
    }
  }
  return { timer: await getTimer(), events };
}

/**
 * An issue was completed: if the timer counts for it, log the time so far. A solo session
 * stops; a shared one keeps running for the remaining issues.
 */
export async function stopTimerForIssue(issueId: number): Promise<GameEvent[]> {
  const t = await current();
  if (!t) return [];
  const ids = idsOf(t);
  if (!ids.includes(issueId)) return [];
  const now = Date.now();
  if (ids.length === 1) {
    const events = await finalize(t, now);
    await db.delete(activeTimer).where(eq(activeTimer.id, 1));
    return events;
  }
  const cp = await checkpoint(t, now);
  const rest = ids.filter((x) => x !== issueId);
  await db.update(activeTimer).set({ issueIds: rest, issueId: rest[0], loggedSec: cp.loggedSec }).where(eq(activeTimer.id, 1));
  return cp.events;
}

/** An issue is being deleted: drop it from the running session without logging. */
export async function forgetIssueInTimer(issueIds: number[]) {
  const t = await current();
  if (!t) return;
  const ids = idsOf(t);
  const rest = ids.filter((x) => !issueIds.includes(x));
  if (rest.length === ids.length) return;
  await db.update(activeTimer).set({ issueIds: rest, issueId: rest[0] ?? null }).where(eq(activeTimer.id, 1));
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
