import { and, asc, desc, eq, inArray, isNull, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ChecklistItem } from "@/db/schema";
import { DIFFICULTY_META, type Difficulty, type Status } from "@/lib/constants";
import { addDays, dayKey, isDueOn } from "@/lib/day";
import { DAILY_BASE_XP, GOLD_RATIO, HABIT_BASE_XP, TODO_BASE_XP } from "@/lib/game";
import type { GameEvent, HabitDTO, RewardDTO, TreatDTO } from "@/lib/types";
import {
  applyDamage,
  checkStreak,
  getPlayerRow,
  getSettingsRow,
  grantReward,
  heal,
  logActivity,
  revokeReward,
  revokeTreat,
  unlockTreat,
} from "./game";

const { habits, habitLogs, rewards, player, issues, treats } = schema;

/** Each finished subtask adds 10% to the completion reward (up to double). */
function checklistBonus(h: typeof habits.$inferSelect, today: string) {
  const done = liveChecklist(h, today).filter((c) => c.done).length;
  return 1 + Math.min(10, done) * 0.1;
}

/** Dailies' subtasks reset every day: a tick only counts on the day it was made. */
function liveChecklist(h: typeof habits.$inferSelect, today: string): ChecklistItem[] {
  const items = h.checklist ?? [];
  if (h.type === "daily" && h.checklistDay !== today) return items.map((c) => ({ ...c, done: false }));
  return items;
}

export async function listHabits(): Promise<HabitDTO[]> {
  const today = dayKey();
  const yesterday = addDays(today, -1);
  const rows = await db
    .select()
    .from(habits)
    .where(eq(habits.archived, false))
    .orderBy(asc(habits.sortOrder), asc(habits.id));
  const logs = await db.select().from(habitLogs).where(eq(habitLogs.day, today));
  const issueIds = [...new Set(rows.map((r) => r.issueId).filter((x): x is number => x != null))];
  const { issuePrefix } = await getSettingsRow();
  const linked = issueIds.length
    ? await db.select({ id: issues.id, number: issues.number, title: issues.title, status: issues.status }).from(issues).where(inArray(issues.id, issueIds))
    : [];
  return rows.map((h) => {
    const mine = logs.filter((l) => l.habitId === h.id);
    const upToday = mine.filter((l) => l.delta > 0).length;
    const downToday = mine.filter((l) => l.delta < 0).length;
    // A habit's streak only survives if the last + was today or yesterday.
    const streak = h.type === "habit" && (!h.lastUpDay || h.lastUpDay < yesterday) ? 0 : h.streak;
    return {
      id: h.id,
      type: h.type as HabitDTO["type"],
      title: h.title,
      notes: h.notes,
      difficulty: h.difficulty as Difficulty,
      up: h.up,
      down: h.down,
      repeatDays: h.repeatDays,
      streak,
      bestStreak: h.bestStreak,
      completed: h.completed,
      completedAt: h.completedAt,
      sortOrder: h.sortOrder,
      checklist: liveChecklist(h, today),
      issueId: h.issueId,
      customReward: h.customReward,
      issue: (() => {
        const i = linked.find((x) => x.id === h.issueId);
        return i ? { identifier: `${issuePrefix}-${i.number}`, title: i.title, status: i.status as Status } : null;
      })(),
      dueToday: h.type === "daily" ? isDueOn(h.repeatDays, today) : true,
      doneToday: h.type === "daily" ? upToday > 0 : h.completed,
      upToday,
      downToday,
    };
  });
}

export type HabitInput = {
  type: "habit" | "daily" | "todo";
  title: string;
  notes?: string;
  difficulty?: Difficulty;
  up?: boolean;
  down?: boolean;
  repeatDays?: number;
  checklist?: ChecklistItem[];
  issueId?: number | null;
  customReward?: string;
};

export async function createHabit(input: HabitInput) {
  const issue = input.issueId ? await db.query.issues.findFirst({ where: eq(issues.id, input.issueId) }) : null;
  const [first] = await db.select({ o: habits.sortOrder }).from(habits).orderBy(asc(habits.sortOrder)).limit(1);
  const [row] = await db
    .insert(habits)
    .values({
      type: input.type,
      title: input.title.trim(),
      notes: input.notes ?? "",
      difficulty: input.difficulty ?? "easy",
      up: input.up ?? true,
      down: input.down ?? false,
      repeatDays: input.repeatDays ?? 127,
      checklist: input.checklist ?? [],
      checklistDay: dayKey(),
      issueId: input.type === "todo" ? (issue?.id ?? null) : null,
      customReward: input.customReward?.trim() ?? "",
      // Linking to an issue that's already done → the to-do is done too.
      completed: issue?.status === "done",
      completedAt: issue?.status === "done" ? Date.now() : null,
      sortOrder: (first?.o ?? 1) - 1,
    })
    .returning();
  return row;
}

export async function updateHabit(id: number, patch: Partial<Omit<HabitInput, "type">> & { sortOrder?: number }) {
  const h = await db.query.habits.findFirst({ where: eq(habits.id, id) });
  if (!h) throw new Error("Habit not found");
  const set: Partial<typeof habits.$inferInsert> = { ...patch };
  if (patch.customReward !== undefined) set.customReward = patch.customReward.trim();
  if (patch.checklist !== undefined) {
    // Dailies: carry today's ticks; yesterday's ticks were already reset by liveChecklist.
    set.checklist = patch.checklist.map((c) => ({ id: c.id, text: c.text.trim(), done: c.done })).filter((c) => c.text);
    set.checklistDay = dayKey();
  }
  if (patch.issueId !== undefined) {
    if (h.type !== "todo") delete set.issueId;
    else if (patch.issueId) {
      const issue = await db.query.issues.findFirst({ where: eq(issues.id, patch.issueId) });
      if (!issue) throw new Error("Issue not found");
      if (issue.status === "done" && !h.completed) Object.assign(set, { completed: true, completedAt: Date.now() });
    }
  }
  const [row] = await db.update(habits).set(set).where(eq(habits.id, id)).returning();
  return row;
}

/**
 * Keep to-dos linked to an issue in step with it. Called by updateIssue when the
 * issue is completed or reopened (rewards come from the issue itself).
 */
export async function syncLinkedTodos(issueId: number, done: boolean, source: string): Promise<GameEvent[]> {
  const events: GameEvent[] = [];
  const rows = await db.query.habits.findMany({
    where: and(eq(habits.issueId, issueId), eq(habits.type, "todo"), eq(habits.archived, false), eq(habits.completed, !done)),
  });
  for (const t of rows) {
    await db
      .update(habits)
      .set({ completed: done, completedAt: done ? Date.now() : null })
      .where(eq(habits.id, t.id));
    if (t.customReward) {
      if (done) events.push(...(await unlockTreat({ title: t.customReward, source, habitId: t.id })));
      else await revokeTreat({ habitId: t.id });
    }
  }
  return events;
}

export async function deleteHabit(id: number) {
  await db.update(habits).set({ archived: true }).where(eq(habits.id, id));
}

/** + / − for habits, check / uncheck for dailies and to-dos. */
export async function scoreHabit(id: number, direction: "up" | "down"): Promise<GameEvent[]> {
  const h = await db.query.habits.findFirst({ where: eq(habits.id, id) });
  if (!h) throw new Error("Habit not found");
  const today = dayKey();
  const meta = DIFFICULTY_META[h.difficulty as Difficulty] ?? DIFFICULTY_META.easy;
  const events: GameEvent[] = [];

  if (h.type === "habit") {
    if (direction === "up") {
      const base = HABIT_BASE_XP * meta.mult;
      const r = await grantReward({ baseXp: base, baseGold: base * GOLD_RATIO, reason: h.title, canCrit: true });
      events.push(...r.events);
      const streak = h.lastUpDay === today ? h.streak : h.lastUpDay === addDays(today, -1) ? h.streak + 1 : 1;
      await db
        .update(habits)
        .set({ streak, bestStreak: Math.max(h.bestStreak, streak), lastUpDay: today })
        .where(eq(habits.id, id));
      await db.insert(habitLogs).values({ habitId: id, day: today, delta: 1, xp: r.xp, gold: r.gold });
      await logActivity({ type: "habit", habitId: id, payload: { title: h.title, delta: 1, xp: r.xp, crit: r.crit } });
    } else {
      events.push(...(await applyDamage(meta.damage, h.title)));
      await db.insert(habitLogs).values({ habitId: id, day: today, delta: -1 });
      await logActivity({ type: "habit", habitId: id, payload: { title: h.title, delta: -1, hp: meta.damage } });
    }
    return events;
  }

  if (h.type === "daily") {
    const existing = await db.query.habitLogs.findFirst({
      where: and(eq(habitLogs.habitId, id), eq(habitLogs.day, today), eq(habitLogs.delta, 1)),
    });
    if (direction === "up") {
      if (existing) return events;
      const streak = h.streak + 1;
      // Dailies reward consistency: +5% per streak day on the base, up to +50%.
      const base = DAILY_BASE_XP * meta.mult * (1 + Math.min(h.streak, 10) * 0.05) * checklistBonus(h, today);
      const r = await grantReward({
        baseXp: base,
        baseGold: base * GOLD_RATIO,
        reason: h.title,
        canCrit: true,
        noGold: !!h.customReward,
      });
      events.push(...r.events);
      if (h.customReward) events.push(...(await unlockTreat({ title: h.customReward, source: h.title, habitId: id })));
      await db
        .update(habits)
        .set({ streak, bestStreak: Math.max(h.bestStreak, streak), lastUpDay: today })
        .where(eq(habits.id, id));
      await db.insert(habitLogs).values({ habitId: id, day: today, delta: 1, xp: r.xp, gold: r.gold });
      await logActivity({ type: "daily", habitId: id, payload: { title: h.title, streak, xp: r.xp, crit: r.crit } });
    } else {
      if (!existing) return events;
      events.push(...(await revokeReward(existing.xp, existing.gold, `Unchecked ${h.title}`)));
      if (h.customReward) await revokeTreat({ habitId: id });
      await db.delete(habitLogs).where(eq(habitLogs.id, existing.id));
      await db
        .update(habits)
        .set({ streak: Math.max(0, h.streak - 1) })
        .where(eq(habits.id, id));
    }
    events.push(...(await checkStreak()));
    return events;
  }

  // todo
  const issue = h.issueId ? await db.query.issues.findFirst({ where: eq(issues.id, h.issueId) }) : null;
  const { updateIssue } = await import("./issues");
  if (direction === "up") {
    if (h.completed) return events;
    await db.update(habits).set({ completed: true, completedAt: Date.now() }).where(eq(habits.id, id));
    if (h.customReward) events.push(...(await unlockTreat({ title: h.customReward, source: h.title, habitId: id })));
    if (issue) {
      // Linked: finishing the to-do finishes the issue — the issue's reward is the payout.
      if (issue.status !== "done") {
        const r = await updateIssue(issue.id, { status: "done" }, { viaTodo: true });
        events.push(...r.events);
      }
      await logActivity({ type: "todo", habitId: id, issueId: issue.id, projectId: issue.projectId, payload: { title: h.title, linked: true } });
    } else {
      const base = TODO_BASE_XP * meta.mult * checklistBonus(h, today);
      const r = await grantReward({ baseXp: base, baseGold: base * GOLD_RATIO, reason: h.title, canCrit: true, noGold: !!h.customReward });
      events.push(...r.events);
      await db.insert(habitLogs).values({ habitId: id, day: today, delta: 1, xp: r.xp, gold: r.gold });
      await logActivity({ type: "todo", habitId: id, payload: { title: h.title, xp: r.xp, crit: r.crit } });
    }
  } else {
    if (!h.completed) return events;
    await db.update(habits).set({ completed: false, completedAt: null }).where(eq(habits.id, id));
    if (h.customReward) await revokeTreat({ habitId: id });
    if (issue) {
      if (issue.status === "done") {
        const r = await updateIssue(issue.id, { status: "todo" }, { viaTodo: true });
        events.push(...r.events);
      }
    } else {
      const last = await db.query.habitLogs.findFirst({
        where: and(eq(habitLogs.habitId, id), eq(habitLogs.delta, 1)),
        orderBy: desc(habitLogs.id),
      });
      if (last) {
        events.push(...(await revokeReward(last.xp, last.gold, `Reopened ${h.title}`)));
        await db.delete(habitLogs).where(eq(habitLogs.id, last.id));
      }
    }
  }
  return events;
}

// ─── Treats ────────────────────────────────────────────────────────────────

export async function listTreats(): Promise<TreatDTO[]> {
  const open = await db.select().from(treats).where(isNull(treats.claimedAt)).orderBy(desc(treats.earnedAt));
  const claimed = await db
    .select()
    .from(treats)
    .where(isNotNull(treats.claimedAt))
    .orderBy(desc(treats.claimedAt))
    .limit(30);
  return [...open, ...claimed].map((t) => ({ id: t.id, title: t.title, source: t.source, earnedAt: t.earnedAt, claimedAt: t.claimedAt }));
}

export async function claimTreat(id: number, claimed = true) {
  await db.update(treats).set({ claimedAt: claimed ? Date.now() : null }).where(eq(treats.id, id));
}

export async function deleteTreat(id: number) {
  await db.delete(treats).where(eq(treats.id, id));
}

// ─── Rewards shop ──────────────────────────────────────────────────────────

export async function listRewards(): Promise<RewardDTO[]> {
  const rows = await db
    .select()
    .from(rewards)
    .where(eq(rewards.archived, false))
    .orderBy(asc(rewards.sortOrder), asc(rewards.id));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    notes: r.notes,
    icon: r.icon,
    cost: r.cost,
    kind: r.kind as RewardDTO["kind"],
    timesRedeemed: r.timesRedeemed,
    sortOrder: r.sortOrder,
  }));
}

export async function createReward(input: { title: string; cost: number; icon?: string; notes?: string }) {
  const [row] = await db
    .insert(rewards)
    .values({ title: input.title.trim(), cost: Math.max(1, Math.round(input.cost)), icon: input.icon || "🎁", notes: input.notes ?? "", sortOrder: Date.now() / 1e13 })
    .returning();
  return row;
}

export async function updateReward(id: number, patch: Partial<{ title: string; cost: number; icon: string; notes: string }>) {
  const [row] = await db.update(rewards).set(patch).where(eq(rewards.id, id)).returning();
  return row;
}

export async function deleteReward(id: number) {
  await db.update(rewards).set({ archived: true }).where(eq(rewards.id, id));
}

export async function redeemReward(id: number): Promise<GameEvent[]> {
  const r = await db.query.rewards.findFirst({ where: eq(rewards.id, id) });
  if (!r) throw new Error("Reward not found");
  const p = await getPlayerRow();
  if (p.gold < r.cost) throw new Error(`Need ${Math.ceil(r.cost - p.gold)} more gold`);
  if (r.kind === "potion" && p.hp >= p.maxHp) throw new Error("Already at full health");
  await db.update(player).set({ gold: Math.round((p.gold - r.cost) * 10) / 10 }).where(eq(player.id, 1));
  await db.update(rewards).set({ timesRedeemed: r.timesRedeemed + 1 }).where(eq(rewards.id, id));
  const events: GameEvent[] = [{ kind: "spend", gold: r.cost, reason: r.title }];
  if (r.kind === "potion") events.push(...(await heal(15, r.title)));
  await logActivity({ type: "reward", payload: { title: r.title, icon: r.icon, cost: r.cost } });
  return events;
}
