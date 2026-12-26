import { and, asc, eq, inArray, min, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { PRIORITY_META, STATUSES, STATUS_META, type Priority, type Status } from "@/lib/constants";
import { dayKey, weekStart } from "@/lib/day";
import { GOLD_RATIO, ISSUE_BASE_XP } from "@/lib/game";
import type { GameEvent, IssueDTO, ModuleDTO, ProjectDTO } from "@/lib/types";
import { getSettingsRow, grantReward, logActivity, revokeReward, revokeTreat, unlockTreat } from "./game";

const { issues, issueLabels, labels, projects, timeEntries, activities, activeTimer, habits, treats, modules, reviews, reviewLogs } = schema;

// ─── Projects ──────────────────────────────────────────────────────────────

export async function listProjects(): Promise<ProjectDTO[]> {
  const rows = await db.select().from(projects).orderBy(asc(projects.sortOrder), asc(projects.id));
  const counts = await db
    .select({ projectId: issues.projectId, status: issues.status, n: sql<number>`count(*)` })
    .from(issues)
    .groupBy(issues.projectId, issues.status);
  const times = await db
    .select({ projectId: timeEntries.projectId, sec: sql<number>`sum(${timeEntries.durationSec})` })
    .from(timeEntries)
    .groupBy(timeEntries.projectId);
  const ws = weekStart(dayKey());
  const weekTimes = await db
    .select({ projectId: timeEntries.projectId, sec: sql<number>`sum(${timeEntries.durationSec})` })
    .from(timeEntries)
    .where(sql`${timeEntries.day} >= ${ws}`)
    .groupBy(timeEntries.projectId);

  return rows.map((p) => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
    for (const r of counts) if (r.projectId === p.id) c[r.status as Status] = Number(r.n);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      color: p.color,
      icon: p.icon,
      sortOrder: p.sortOrder,
      archived: p.archived,
      createdAt: p.createdAt,
      timeSec: Number(times.find((t) => t.projectId === p.id)?.sec ?? 0),
      weekSec: Number(weekTimes.find((t) => t.projectId === p.id)?.sec ?? 0),
      counts: c,
    };
  });
}

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "project"
  );
}

export async function createProject(input: { name: string; description?: string; color?: string; icon?: string }) {
  let slug = slugify(input.name);
  for (let i = 2; await db.query.projects.findFirst({ where: eq(projects.slug, slug) }); i++) {
    slug = `${slugify(input.name)}-${i}`;
  }
  const [{ maxOrder }] = await db.select({ maxOrder: sql<number>`coalesce(max(${projects.sortOrder}), 0)` }).from(projects);
  const [row] = await db
    .insert(projects)
    .values({
      slug,
      name: input.name.trim(),
      description: input.description ?? "",
      color: input.color ?? "#5e6ad2",
      icon: input.icon ?? "◆",
      sortOrder: Number(maxOrder) + 1,
    })
    .returning();
  await logActivity({ type: "project_created", projectId: row.id, payload: { name: row.name } });
  return row;
}

export async function updateProject(
  id: number,
  patch: Partial<{ name: string; description: string; color: string; icon: string; archived: boolean }>,
) {
  const [row] = await db
    .update(projects)
    .set({ ...patch, updatedAt: Date.now() })
    .where(eq(projects.id, id))
    .returning();
  return row;
}

export async function deleteProject(id: number) {
  const ids = (await db.select({ id: issues.id }).from(issues).where(eq(issues.projectId, id))).map((r) => r.id);
  if (ids.length) {
    const { forgetIssueInTimer } = await import("./timer");
    await forgetIssueInTimer(ids);
    await db.delete(reviews).where(inArray(reviews.issueId, ids));
    await db.update(reviewLogs).set({ issueId: null }).where(inArray(reviewLogs.issueId, ids));
    await db.delete(issueLabels).where(inArray(issueLabels.issueId, ids));
    await db.delete(activities).where(inArray(activities.issueId, ids));
    await db.update(timeEntries).set({ issueId: null }).where(inArray(timeEntries.issueId, ids));
    await db.update(habits).set({ issueId: null }).where(inArray(habits.issueId, ids));
    await db.update(treats).set({ issueId: null }).where(inArray(treats.issueId, ids));
  }
  await db.delete(issues).where(eq(issues.projectId, id));
  await db.delete(modules).where(eq(modules.projectId, id));
  await db.delete(activities).where(eq(activities.projectId, id));
  await db.update(timeEntries).set({ projectId: null }).where(eq(timeEntries.projectId, id));
  await db.delete(activeTimer).where(eq(activeTimer.projectId, id));
  await db.delete(projects).where(eq(projects.id, id));
}

// ─── Labels ────────────────────────────────────────────────────────────────

export async function listLabels() {
  return db.select().from(labels).orderBy(asc(labels.name));
}

export async function createLabel(name: string, color: string) {
  const [row] = await db.insert(labels).values({ name: name.trim(), color }).returning();
  return row;
}

export async function deleteLabel(id: number) {
  await db.delete(issueLabels).where(eq(issueLabels.labelId, id));
  await db.delete(labels).where(eq(labels.id, id));
}

// ─── Modules ───────────────────────────────────────────────────────────────

export async function listModules(projectId?: number): Promise<ModuleDTO[]> {
  const rows = await db
    .select()
    .from(modules)
    .where(projectId ? eq(modules.projectId, projectId) : undefined)
    .orderBy(asc(modules.sortOrder), asc(modules.id));
  if (!rows.length) return [];
  const ids = rows.map((m) => m.id);
  const counts = await db
    .select({ moduleId: issues.moduleId, status: issues.status, n: sql<number>`count(*)` })
    .from(issues)
    .where(inArray(issues.moduleId, ids))
    .groupBy(issues.moduleId, issues.status);
  const times = await db
    .select({ moduleId: issues.moduleId, sec: sql<number>`sum(${timeEntries.durationSec})` })
    .from(timeEntries)
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .where(inArray(issues.moduleId, ids))
    .groupBy(issues.moduleId);
  return rows.map((m) => {
    const c = Object.fromEntries(STATUSES.map((st) => [st, 0])) as Record<Status, number>;
    for (const r of counts) if (r.moduleId === m.id) c[r.status as Status] = Number(r.n);
    const total = STATUSES.reduce((a, st) => a + (st === "canceled" ? 0 : c[st]), 0);
    const done = c.done;
    return {
      id: m.id,
      projectId: m.projectId,
      name: m.name,
      description: m.description,
      startDay: m.startDay,
      targetDay: m.targetDay,
      sortOrder: m.sortOrder,
      createdAt: m.createdAt,
      counts: c,
      total,
      done,
      pct: total ? Math.round((done / total) * 100) : 0,
      timeSec: Number(times.find((t) => t.moduleId === m.id)?.sec ?? 0),
    };
  });
}

export async function createModule(input: { projectId: number; name: string; description?: string; startDay?: string | null; targetDay?: string | null }) {
  const project = await db.query.projects.findFirst({ where: eq(projects.id, input.projectId) });
  if (!project) throw new Error("Project not found");
  const [{ maxOrder }] = await db
    .select({ maxOrder: sql<number>`coalesce(max(${modules.sortOrder}), 0)` })
    .from(modules)
    .where(eq(modules.projectId, input.projectId));
  const [row] = await db
    .insert(modules)
    .values({
      projectId: input.projectId,
      name: input.name.trim(),
      description: input.description ?? "",
      startDay: input.startDay ?? null,
      targetDay: input.targetDay ?? null,
      sortOrder: Number(maxOrder) + 1,
    })
    .returning();
  await logActivity({ type: "module_created", projectId: row.projectId, payload: { name: row.name } });
  return (await listModules(row.projectId)).find((m) => m.id === row.id)!;
}

export async function updateModule(
  id: number,
  patch: Partial<{ name: string; description: string; startDay: string | null; targetDay: string | null; sortOrder: number }>,
) {
  const set: Partial<typeof modules.$inferInsert> = { updatedAt: Date.now() };
  if (patch.name !== undefined && patch.name.trim()) set.name = patch.name.trim();
  if (patch.description !== undefined) set.description = patch.description;
  if (patch.startDay !== undefined) set.startDay = patch.startDay;
  if (patch.targetDay !== undefined) set.targetDay = patch.targetDay;
  if (patch.sortOrder !== undefined) set.sortOrder = patch.sortOrder;
  const [row] = await db.update(modules).set(set).where(eq(modules.id, id)).returning();
  if (!row) throw new Error("Module not found");
  return (await listModules(row.projectId)).find((m) => m.id === row.id)!;
}

/** Deleting a module keeps its issues — they just leave the module. */
export async function deleteModule(id: number) {
  await db.update(issues).set({ moduleId: null }).where(eq(issues.moduleId, id));
  await db.delete(modules).where(eq(modules.id, id));
}

// ─── Issues ────────────────────────────────────────────────────────────────

async function hydrate(rows: (typeof issues.$inferSelect)[]): Promise<IssueDTO[]> {
  if (rows.length === 0) return [];
  const { issuePrefix } = await getSettingsRow();
  const ids = rows.map((r) => r.id);
  const ls = await db.select().from(issueLabels).where(inArray(issueLabels.issueId, ids));
  const ts = await db
    .select({ issueId: timeEntries.issueId, sec: sql<number>`sum(${timeEntries.durationSec})` })
    .from(timeEntries)
    .where(inArray(timeEntries.issueId, ids))
    .groupBy(timeEntries.issueId);
  const timeMap = new Map(ts.map((t) => [t.issueId, Number(t.sec)]));
  const subs = await db
    .select({ parentId: issues.parentId, status: issues.status, n: sql<number>`count(*)` })
    .from(issues)
    .where(inArray(issues.parentId, ids))
    .groupBy(issues.parentId, issues.status);
  const subMap = new Map<number, { total: number; done: number }>();
  for (const x of subs) {
    if (x.parentId == null || x.status === "canceled") continue;
    const cur = subMap.get(x.parentId) ?? { total: 0, done: 0 };
    cur.total += Number(x.n);
    if (x.status === "done") cur.done += Number(x.n);
    subMap.set(x.parentId, cur);
  }
  const cards = await db
    .select({ issueId: reviews.issueId, dueDay: reviews.dueDay, intervalDays: reviews.intervalDays, suspended: reviews.suspended })
    .from(reviews)
    .where(inArray(reviews.issueId, ids));
  const cardMap = new Map(cards.map((c) => [c.issueId, { dueDay: c.dueDay, intervalDays: c.intervalDays, suspended: c.suspended }]));
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    identifier: `${issuePrefix}-${r.number}`,
    projectId: r.projectId,
    title: r.title,
    description: r.description,
    status: r.status as Status,
    priority: r.priority as Priority,
    sortOrder: r.sortOrder,
    labelIds: ls.filter((l) => l.issueId === r.id).map((l) => l.labelId),
    timeSec: timeMap.get(r.id) ?? 0,
    customReward: r.customReward,
    moduleId: r.moduleId,
    parentId: r.parentId,
    dueDay: r.dueDay,
    sub: subMap.get(r.id) ?? null,
    review: cardMap.get(r.id) ?? null,
    completedAt: r.completedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function listIssues(filter: { projectId?: number; moduleId?: number; parentId?: number } = {}) {
  const rows = await db
    .select()
    .from(issues)
    .where(
      and(
        filter.projectId ? eq(issues.projectId, filter.projectId) : undefined,
        filter.moduleId ? eq(issues.moduleId, filter.moduleId) : undefined,
        filter.parentId ? eq(issues.parentId, filter.parentId) : undefined,
      ),
    )
    .orderBy(asc(issues.sortOrder), asc(issues.id));
  return hydrate(rows);
}

/** Where a (sub-)issue lives: a sub-issue always shares its parent's project and module. */
async function resolvePlacement(opts: { projectId: number; moduleId?: number | null; parentId?: number | null; selfId?: number }) {
  let { projectId } = opts;
  let moduleId = opts.moduleId ?? null;
  const parentId = opts.parentId ?? null;
  if (parentId) {
    if (parentId === opts.selfId) throw new Error("An issue can't be its own parent");
    const parent = await db.query.issues.findFirst({ where: eq(issues.id, parentId) });
    if (!parent) throw new Error("Parent issue not found");
    if (parent.parentId) throw new Error("Sub-issues can't have sub-issues of their own");
    if (opts.selfId) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(issues).where(eq(issues.parentId, opts.selfId));
      if (Number(n) > 0) throw new Error("This issue has sub-issues, so it can't become one");
    }
    projectId = parent.projectId;
    moduleId = parent.moduleId;
  }
  if (moduleId) {
    const m = await db.query.modules.findFirst({ where: eq(modules.id, moduleId) });
    if (!m || m.projectId !== projectId) moduleId = null;
  }
  return { projectId, moduleId, parentId };
}

/** Accepts a numeric id, a number, or an identifier like "STU-101". */
export async function getIssue(ref: string | number): Promise<IssueDTO | null> {
  let row: typeof issues.$inferSelect | undefined;
  const m = typeof ref === "string" ? ref.match(/^[A-Za-z]+-(\d+)$/) : null;
  if (m) row = await db.query.issues.findFirst({ where: eq(issues.number, Number(m[1])) });
  else row = await db.query.issues.findFirst({ where: eq(issues.id, Number(ref)) });
  if (!row) return null;
  return (await hydrate([row]))[0];
}

export async function createIssue(input: {
  projectId: number;
  title: string;
  description?: string;
  status?: Status;
  priority?: Priority;
  labelIds?: number[];
  customReward?: string;
  moduleId?: number | null;
  parentId?: number | null;
  dueDay?: string | null;
}) {
  const place = await resolvePlacement({ projectId: input.projectId, moduleId: input.moduleId, parentId: input.parentId });
  input = { ...input, projectId: place.projectId };
  const s = await getSettingsRow();
  const number = s.issueCounter + 1;
  await db.update(schema.settings).set({ issueCounter: number }).where(eq(schema.settings.id, 1));
  const status = input.status ?? "todo";
  const [{ lowest }] = await db
    .select({ lowest: min(issues.sortOrder) })
    .from(issues)
    .where(and(eq(issues.projectId, input.projectId), eq(issues.status, status)));
  const [row] = await db
    .insert(issues)
    .values({
      number,
      projectId: input.projectId,
      title: input.title.trim(),
      description: input.description ?? "",
      status,
      priority: input.priority ?? 0,
      customReward: input.customReward?.trim() ?? "",
      moduleId: place.moduleId,
      parentId: place.parentId,
      dueDay: input.dueDay ?? null,
      sortOrder: (lowest ?? 1) - 1,
      completedAt: status === "done" ? Date.now() : null,
    })
    .returning();
  if (input.labelIds?.length) {
    await db.insert(issueLabels).values(input.labelIds.map((labelId) => ({ issueId: row.id, labelId })));
  }
  await logActivity({ type: "issue_created", issueId: row.id, projectId: row.projectId, payload: { title: row.title } });
  if (place.parentId) {
    const parent = await db.query.issues.findFirst({ where: eq(issues.id, place.parentId) });
    if (parent)
      await logActivity({
        type: "sub_issue",
        issueId: parent.id,
        projectId: parent.projectId,
        payload: { identifier: `${s.issuePrefix}-${row.number}`, title: row.title },
      });
  }
  return (await hydrate([row]))[0];
}

export type IssuePatch = Partial<{
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  projectId: number;
  sortOrder: number;
  labelIds: number[];
  customReward: string;
  moduleId: number | null;
  parentId: number | null;
  dueDay: string | null;
}>;

export async function updateIssue(
  id: number,
  patch: IssuePatch,
  opts: { viaTodo?: boolean } = {},
): Promise<{ issue: IssueDTO; events: GameEvent[] }> {
  const cur = await db.query.issues.findFirst({ where: eq(issues.id, id) });
  if (!cur) throw new Error("Issue not found");
  const events: GameEvent[] = [];
  const set: Partial<typeof issues.$inferInsert> = { updatedAt: Date.now() };
  const { issuePrefix } = await getSettingsRow();
  const ident = `${issuePrefix}-${cur.number}`;
  const base = { issueId: id, projectId: patch.projectId ?? cur.projectId };

  if (patch.title !== undefined && patch.title.trim() && patch.title !== cur.title) {
    set.title = patch.title.trim();
    await logActivity({ ...base, type: "title", payload: { from: cur.title, to: set.title } });
  }
  if (patch.description !== undefined && patch.description !== cur.description) {
    set.description = patch.description;
  }
  if (patch.sortOrder !== undefined) set.sortOrder = patch.sortOrder;
  if (patch.customReward !== undefined && patch.customReward.trim() !== cur.customReward) {
    set.customReward = patch.customReward.trim();
    await logActivity({ ...base, type: "custom_reward", payload: { from: cur.customReward, to: set.customReward } });
  }
  const customReward = set.customReward ?? cur.customReward;

  if (patch.priority !== undefined && patch.priority !== cur.priority) {
    set.priority = patch.priority;
    await logActivity({
      ...base,
      type: "priority",
      payload: { from: PRIORITY_META[cur.priority as Priority].label, to: PRIORITY_META[patch.priority].label },
    });
  }

  // Placement: project, module and parent move together (sub-issues follow their parent).
  if (patch.projectId !== undefined || patch.moduleId !== undefined || patch.parentId !== undefined) {
    const wantsParent = patch.parentId !== undefined ? patch.parentId : cur.parentId;
    // Moving to another project detaches it from a parent there.
    const parentId = patch.projectId !== undefined && patch.projectId !== cur.projectId && patch.parentId === undefined ? null : wantsParent;
    const place = await resolvePlacement({
      projectId: patch.projectId ?? cur.projectId,
      moduleId: patch.moduleId !== undefined ? patch.moduleId : patch.projectId !== undefined && patch.projectId !== cur.projectId ? null : cur.moduleId,
      parentId,
      selfId: id,
    });
    patch = { ...patch, projectId: place.projectId };
    if (place.parentId !== cur.parentId) {
      set.parentId = place.parentId;
      const p = place.parentId ? await db.query.issues.findFirst({ where: eq(issues.id, place.parentId) }) : null;
      await logActivity({ ...base, type: "parent", payload: { to: p ? `${issuePrefix}-${p.number}` : null, title: p?.title ?? null } });
    }
    if (place.moduleId !== cur.moduleId) {
      set.moduleId = place.moduleId;
      const [from, to] = await Promise.all([
        cur.moduleId ? db.query.modules.findFirst({ where: eq(modules.id, cur.moduleId) }) : null,
        place.moduleId ? db.query.modules.findFirst({ where: eq(modules.id, place.moduleId) }) : null,
      ]);
      await logActivity({ ...base, type: "module", payload: { from: from?.name ?? null, to: to?.name ?? null } });
    }
  }
  if (patch.dueDay !== undefined && patch.dueDay !== cur.dueDay) {
    set.dueDay = patch.dueDay;
    await logActivity({ ...base, type: "due", payload: { to: patch.dueDay } });
  }

  if (patch.projectId !== undefined && patch.projectId !== cur.projectId) {
    set.projectId = patch.projectId;
    const [from, to] = await Promise.all([
      db.query.projects.findFirst({ where: eq(projects.id, cur.projectId) }),
      db.query.projects.findFirst({ where: eq(projects.id, patch.projectId) }),
    ]);
    await logActivity({ ...base, type: "project", payload: { from: from?.name, to: to?.name } });
  }

  if (patch.status !== undefined && patch.status !== cur.status) {
    set.status = patch.status;
    const payload: Record<string, unknown> = {
      from: STATUS_META[cur.status as Status].label,
      to: STATUS_META[patch.status].label,
      toKey: patch.status,
    };
    if (patch.status === "done") {
      set.completedAt = Date.now();
      // Finishing an issue ends its focus session: log the time (and its XP) right away.
      const { stopTimerForIssue } = await import("./timer");
      events.push(...(await stopTimerForIssue(id)));
      const linked = await db.query.habits.findMany({ where: and(eq(habits.issueId, id), eq(habits.archived, false)) });
      // A custom real-life reward (on the issue or its linked to-do) replaces the gold.
      const noGold = !!customReward || linked.some((t) => t.customReward);
      if (cur.rewardXp === 0) {
        const pr = (patch.priority ?? cur.priority) as Priority;
        const baseXp = ISSUE_BASE_XP[pr];
        const r = await grantReward({
          baseXp,
          baseGold: baseXp * GOLD_RATIO,
          reason: `Completed ${ident}`,
          canCrit: true,
          big: pr === 1 || pr === 2,
          noGold,
        });
        set.rewardXp = r.xp;
        set.rewardGold = r.gold;
        payload.xp = r.xp;
        payload.crit = r.crit;
        events.push(...r.events);
      }
      const title = set.title ?? cur.title;
      if (customReward) events.push(...(await unlockTreat({ title: customReward, source: `${ident} · ${title}`, issueId: id })));
      const { syncLinkedTodos } = await import("./habits");
      events.push(...(await syncLinkedTodos(id, true, `${ident} · ${title}`)));
      const { autoReview } = await getSettingsRow();
      if (autoReview) {
        const { addReview } = await import("./reviews");
        await addReview(id);
      }
    } else if (cur.status === "done") {
      set.completedAt = null;
      if (cur.rewardXp > 0) {
        events.push(...(await revokeReward(cur.rewardXp, cur.rewardGold, `Reopened ${ident}`)));
        set.rewardXp = 0;
        set.rewardGold = 0;
      }
      if (cur.customReward) await revokeTreat({ issueId: id });
      const { syncLinkedTodos } = await import("./habits");
      events.push(...(await syncLinkedTodos(id, false, ident)));
    }
    await logActivity({ ...base, type: "status", payload });
  }

  if (patch.labelIds !== undefined) {
    const existing = (await db.select().from(issueLabels).where(eq(issueLabels.issueId, id))).map((l) => l.labelId);
    const added = patch.labelIds.filter((l) => !existing.includes(l));
    const removed = existing.filter((l) => !patch.labelIds!.includes(l));
    if (added.length || removed.length) {
      await db.delete(issueLabels).where(eq(issueLabels.issueId, id));
      if (patch.labelIds.length) {
        await db.insert(issueLabels).values(patch.labelIds.map((labelId) => ({ issueId: id, labelId })));
      }
      const all = await listLabels();
      const name = (lid: number) => all.find((l) => l.id === lid)?.name ?? "?";
      await logActivity({
        ...base,
        type: "labels",
        payload: { added: added.map(name), removed: removed.map(name) },
      });
    }
  }

  const [row] = await db.update(issues).set(set).where(eq(issues.id, id)).returning();
  if (set.projectId !== undefined) {
    await db.update(activities).set({ projectId: set.projectId }).where(eq(activities.issueId, id));
    await db.update(timeEntries).set({ projectId: set.projectId }).where(eq(timeEntries.issueId, id));
  }
  // Sub-issues follow their parent to its project and module.
  if (set.projectId !== undefined || set.moduleId !== undefined) {
    const kids = await db.select({ id: issues.id }).from(issues).where(eq(issues.parentId, id));
    if (kids.length) {
      const kidIds = kids.map((k) => k.id);
      await db.update(issues).set({ projectId: row.projectId, moduleId: row.moduleId, updatedAt: Date.now() }).where(inArray(issues.id, kidIds));
      if (set.projectId !== undefined) {
        await db.update(activities).set({ projectId: row.projectId }).where(inArray(activities.issueId, kidIds));
        await db.update(timeEntries).set({ projectId: row.projectId }).where(inArray(timeEntries.issueId, kidIds));
      }
    }
  }
  return { issue: (await hydrate([row]))[0], events };
}

/** Deleting a parent keeps its sub-issues (they become top-level issues). */
export async function deleteIssue(id: number) {
  const { forgetIssueInTimer } = await import("./timer");
  await forgetIssueInTimer([id]);
  await db.update(issues).set({ parentId: null }).where(eq(issues.parentId, id));
  await db.delete(reviews).where(eq(reviews.issueId, id));
  await db.update(reviewLogs).set({ issueId: null }).where(eq(reviewLogs.issueId, id));
  await db.update(habits).set({ issueId: null }).where(eq(habits.issueId, id));
  await db.update(treats).set({ issueId: null }).where(eq(treats.issueId, id));
  await db.delete(issueLabels).where(eq(issueLabels.issueId, id));
  await db.delete(activities).where(eq(activities.issueId, id));
  await db.update(timeEntries).set({ issueId: null }).where(eq(timeEntries.issueId, id));
  await db.delete(issues).where(eq(issues.id, id));
}
