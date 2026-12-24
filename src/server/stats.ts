import { and, desc, eq, gte, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, dayKey, weekStart } from "@/lib/day";
import type { ActivityDTO, StatsDTO } from "@/lib/types";
import { getSettingsRow } from "./game";

const { timeEntries, activities, issues, habitLogs } = schema;

export async function getStats(): Promise<StatsDTO> {
  const today = dayKey();
  const from = addDays(today, -371);
  const ws = weekStart(today);

  const focus = await db
    .select({ day: timeEntries.day, sec: sql<number>`sum(${timeEntries.durationSec})` })
    .from(timeEntries)
    .where(gte(timeEntries.day, from))
    .groupBy(timeEntries.day);

  // Completions come from durable tables (not the activity log, which is pruned).
  const habitDone = await db
    .select({ day: habitLogs.day, n: sql<number>`count(*)` })
    .from(habitLogs)
    .where(and(gte(habitLogs.day, from), eq(habitLogs.delta, 1)))
    .groupBy(habitLogs.day);
  const fromMs = Date.now() - 373 * 86_400_000;
  const doneIssues = await db
    .select({ completedAt: issues.completedAt })
    .from(issues)
    .where(and(eq(issues.status, "done"), isNotNull(issues.completedAt), gte(issues.completedAt, fromMs)));
  const completions = new Map<string, number>(habitDone.map((h) => [h.day, Number(h.n)]));
  let doneThisWeek = 0;
  for (const i of doneIssues) {
    const d = dayKey(i.completedAt!);
    completions.set(d, (completions.get(d) ?? 0) + 1);
    if (d >= ws) doneThisWeek++;
  }

  const focusMap = new Map(focus.map((f) => [f.day, Number(f.sec)]));
  const compMap = completions;
  const heatmap: StatsDTO["heatmap"] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) {
    heatmap.push({ day: d, focusSec: focusMap.get(d) ?? 0, completions: compMap.get(d) ?? 0 });
  }

  const last7 = heatmap.slice(-7).map((h) => ({ day: h.day, focusSec: h.focusSec }));
  const weekSec = heatmap.filter((h) => h.day >= ws).reduce((a, h) => a + h.focusSec, 0);
  const [total] = await db.select({ sec: sql<number>`coalesce(sum(${timeEntries.durationSec}),0)` }).from(timeEntries);

  const projectWeek = await db
    .select({ projectId: timeEntries.projectId, sec: sql<number>`sum(${timeEntries.durationSec})` })
    .from(timeEntries)
    .where(gte(timeEntries.day, ws))
    .groupBy(timeEntries.projectId);

  return {
    today,
    heatmap,
    last7,
    todaySec: focusMap.get(today) ?? 0,
    weekSec,
    totalSec: Number(total?.sec ?? 0),
    doneThisWeek,
    projectWeek: projectWeek
      .filter((p) => p.projectId != null)
      .map((p) => ({ projectId: p.projectId!, sec: Number(p.sec) })),
  };
}

export async function listActivity(opts: {
  issueId?: number;
  projectId?: number;
  limit?: number;
  /** notes = your progress log, changes = automatic history. */
  kind?: "notes" | "changes";
}): Promise<ActivityDTO[]> {
  const scope = opts.issueId
    ? eq(activities.issueId, opts.issueId)
    : opts.projectId
      ? eq(activities.projectId, opts.projectId)
      : undefined;
  const kind =
    opts.kind === "notes" ? eq(activities.type, "comment") : opts.kind === "changes" ? ne(activities.type, "comment") : undefined;
  const where = and(scope, kind);
  const rows = await db
    .select()
    .from(activities)
    .where(where)
    .orderBy(desc(activities.createdAt), desc(activities.id))
    .limit(Math.min(opts.limit ?? 100, 500));

  const issueIds = [...new Set(rows.map((r) => r.issueId).filter((x): x is number => x != null))];
  const { issuePrefix } = await getSettingsRow();
  const issueRows = issueIds.length
    ? await db.select({ id: issues.id, number: issues.number, title: issues.title }).from(issues).where(inArray(issues.id, issueIds))
    : [];
  const map = new Map(issueRows.map((i) => [i.id, { identifier: `${issuePrefix}-${i.number}`, title: i.title }]));
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    issueId: r.issueId,
    projectId: r.projectId,
    habitId: r.habitId,
    body: r.body,
    payload: r.payload ?? {},
    createdAt: r.createdAt,
    issue: r.issueId ? (map.get(r.issueId) ?? null) : null,
  }));
}

export async function addComment(opts: { issueId?: number | null; projectId?: number | null; body: string }) {
  const { logActivity } = await import("./game");
  let projectId = opts.projectId ?? null;
  if (opts.issueId) {
    const issue = await db.query.issues.findFirst({ where: eq(issues.id, opts.issueId) });
    projectId = issue?.projectId ?? projectId;
  }
  return logActivity({ type: "comment", issueId: opts.issueId ?? null, projectId, body: opts.body.trim() });
}

export async function deleteComment(id: number) {
  await db.delete(activities).where(and(eq(activities.id, id), eq(activities.type, "comment")));
}
