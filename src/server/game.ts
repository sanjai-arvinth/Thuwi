import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { currentScope, db, schema } from "@/db";
import { DIFFICULTY_META, STREAK_MILESTONES, type Difficulty } from "@/lib/constants";
import { addDays, dayKey, isDueOn } from "@/lib/day";
import { levelFromXp, rollCrit, streakMultiplier } from "@/lib/game";
import type { GameEvent, PlayerDTO, SettingsDTO } from "@/lib/types";

const { player, settings, habits, habitLogs, timeEntries, activities, treats, media } = schema;

// ─── Singletons ────────────────────────────────────────────────────────────

export async function getSettingsRow() {
  const row = await db.query.settings.findFirst({ where: eq(settings.id, 1) });
  if (row) return row;
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  return (await db.query.settings.findFirst({ where: eq(settings.id, 1) }))!;
}

export async function getSettings(): Promise<SettingsDTO> {
  const s = await getSettingsRow();
  const sounds = await db.select({ slot: media.slot, name: media.name }).from(media);
  const sound = (slot: string) => sounds.find((m) => m.slot === `sound:${slot}`)?.name ?? null;
  return {
    issuePrefix: s.issuePrefix,
    dailyGoalMin: s.dailyGoalMin,
    hpPenalty: s.hpPenalty,
    pomodoroFocusMin: s.pomodoroFocusMin,
    pomodoroBreakMin: s.pomodoroBreakMin,
    changeLogLimit: s.changeLogLimit,
    autoReview: s.autoReview,
    sounds: { tier: sound("tier"), league: sound("league") },
  };
}

export async function getPlayerRow() {
  const row = await db.query.player.findFirst({ where: eq(player.id, 1) });
  if (row) return row;
  await db.insert(player).values({ id: 1, lastCronDay: dayKey() }).onConflictDoNothing();
  return (await db.query.player.findFirst({ where: eq(player.id, 1) }))!;
}

export async function logActivity(a: {
  type: string;
  issueId?: number | null;
  projectId?: number | null;
  habitId?: number | null;
  body?: string;
  payload?: Record<string, unknown>;
  at?: number;
}) {
  const at = a.at ?? Date.now();
  const [row] = await db
    .insert(activities)
    .values({
      type: a.type,
      issueId: a.issueId ?? null,
      projectId: a.projectId ?? null,
      habitId: a.habitId ?? null,
      body: a.body ?? "",
      payload: a.payload ?? {},
      day: dayKey(at),
      createdAt: at,
    })
    .returning();
  if (a.type !== "comment") await pruneChanges(row);
  return row;
}

/** Activity rows that are automatic change history (everything except your own notes). */
const isChange = sql`${activities.type} <> 'comment'`;

/**
 * Keep only the newest N change entries per issue (and per project for project-level
 * events, 4×N for global ones like habits and level-ups). Your notes are never pruned.
 */
async function pruneChanges(row: typeof activities.$inferSelect) {
  const { changeLogLimit: n } = await getSettingsRow();
  const scope = row.issueId
    ? eq(activities.issueId, row.issueId)
    : row.projectId
      ? and(isNull(activities.issueId), eq(activities.projectId, row.projectId))
      : and(isNull(activities.issueId), isNull(activities.projectId));
  const keep = row.issueId || row.projectId ? n : n * 4;
  const cutoff = await db
    .select({ id: activities.id })
    .from(activities)
    .where(and(scope, isChange))
    .orderBy(desc(activities.createdAt), desc(activities.id))
    .limit(1)
    .offset(keep);
  if (!cutoff.length) return;
  const edge = await db.query.activities.findFirst({ where: eq(activities.id, cutoff[0].id) });
  if (!edge) return;
  await db
    .delete(activities)
    .where(
      and(
        scope,
        isChange,
        sql`(${activities.createdAt} < ${edge.createdAt} or (${activities.createdAt} = ${edge.createdAt} and ${activities.id} <= ${edge.id}))`,
      ),
    );
}

/** Re-apply the change-log limit everywhere (after the limit is lowered). */
export async function pruneAllChanges() {
  const { changeLogLimit: n } = await getSettingsRow();
  await db.run(sql`
    delete from activities where id in (
      select id from (
        select id, issue_id, project_id,
          row_number() over (
            partition by coalesce(issue_id, -1), case when issue_id is null then coalesce(project_id, -1) else 0 end
            order by created_at desc, id desc
          ) as rn
        from activities where type <> 'comment'
      ) where rn > case when issue_id is null and project_id is null then ${n * 4} else ${n} end
    )`);
}

// ─── Treats (custom real-life rewards) ─────────────────────────────────────

export async function unlockTreat(t: { title: string; source: string; habitId?: number | null; issueId?: number | null }): Promise<GameEvent[]> {
  const title = t.title.trim();
  if (!title) return [];
  await db.insert(treats).values({ title, source: t.source, habitId: t.habitId ?? null, issueId: t.issueId ?? null });
  await logActivity({ type: "treat", habitId: t.habitId ?? null, issueId: t.issueId ?? null, payload: { title, source: t.source } });
  return [{ kind: "treat", title, source: t.source }];
}

/** Undo the most recent unclaimed treat from this source (task reopened / unchecked). */
export async function revokeTreat(src: { habitId?: number | null; issueId?: number | null }) {
  const where = src.habitId
    ? and(eq(treats.habitId, src.habitId), isNull(treats.claimedAt))
    : src.issueId
      ? and(eq(treats.issueId, src.issueId), isNull(treats.habitId), isNull(treats.claimedAt))
      : undefined;
  if (!where) return;
  const last = await db.query.treats.findFirst({ where, orderBy: desc(treats.id) });
  if (last) await db.delete(treats).where(eq(treats.id, last.id));
}

// ─── Day stats & streak ────────────────────────────────────────────────────

export async function dayStats(day: string) {
  const [focus] = await db
    .select({ sec: sql<number>`coalesce(sum(${timeEntries.durationSec}), 0)` })
    .from(timeEntries)
    .where(eq(timeEntries.day, day));

  const dailies = await db.query.habits.findMany({
    where: and(eq(habits.type, "daily"), eq(habits.archived, false)),
  });
  const due = dailies.filter((d) => isDueOn(d.repeatDays, day) && dayKey(d.createdAt) <= day);
  const doneRows = await db
    .select({ habitId: habitLogs.habitId })
    .from(habitLogs)
    .where(and(eq(habitLogs.day, day), eq(habitLogs.delta, 1)));
  const doneSet = new Set(doneRows.map((r) => r.habitId));
  const dailiesDone = due.filter((d) => doneSet.has(d.id)).length;

  const s = await getSettingsRow();
  const goalSec = s.dailyGoalMin * 60;
  const focusSec = Number(focus?.sec ?? 0);
  const qualified = focusSec >= goalSec || (due.length > 0 && dailiesDone === due.length);
  return { focusSec, goalSec, qualified, dailiesDue: due.length, dailiesDone, due, doneSet };
}

/**
 * Habitica-style "cron": when a new day starts, settle every day since the last run.
 *  - global streak: continues only if each settled day qualified
 *  - dailies missed yesterday: gentle HP damage (if enabled) + their streak resets
 */
export async function runCron(): Promise<GameEvent[]> {
  const today = dayKey();
  const p = await getPlayerRow();
  const events: GameEvent[] = [];
  if (!p.lastCronDay) {
    await db.update(player).set({ lastCronDay: today }).where(eq(player.id, 1));
    return events;
  }
  if (p.lastCronDay >= today) return events;

  // Claim the cron first so concurrent requests don't double-apply it.
  const claimed = await db
    .update(player)
    .set({ lastCronDay: today })
    .where(and(eq(player.id, 1), eq(player.lastCronDay, p.lastCronDay)))
    .returning();
  if (claimed.length === 0) return events;

  const s = await getSettingsRow();
  let streak = p.streak;
  let best = p.bestStreak;
  let damage = 0;
  const yesterday = addDays(today, -1);

  // Cap the walk at 60 days — beyond that the streak is surely gone anyway.
  let day = p.lastCronDay < addDays(today, -60) ? addDays(today, -60) : p.lastCronDay;
  while (day < today) {
    const st = await dayStats(day);
    if (st.qualified) {
      streak++;
      best = Math.max(best, streak);
    } else {
      streak = 0;
    }
    for (const d of st.due) {
      if (!st.doneSet.has(d.id)) {
        if (d.streak !== 0) await db.update(habits).set({ streak: 0 }).where(eq(habits.id, d.id));
        if (day === yesterday) damage += DIFFICULTY_META[d.difficulty as Difficulty]?.damage ?? 2;
      }
    }
    day = addDays(day, 1);
  }

  await db.update(player).set({ streak, bestStreak: best, qualifiedDay: null }).where(eq(player.id, 1));
  if (s.hpPenalty && damage > 0) {
    events.push(...(await applyDamage(damage, "Missed dailies yesterday")));
  }
  return events;
}

/** Call after anything that can change today's qualification (focus time, dailies). */
export async function checkStreak(): Promise<GameEvent[]> {
  const today = dayKey();
  const p = await getPlayerRow();
  const st = await dayStats(today);
  if (st.qualified && p.qualifiedDay !== today) {
    const value = p.streak + 1;
    await db
      .update(player)
      .set({ qualifiedDay: today, bestStreak: Math.max(p.bestStreak, value) })
      .where(eq(player.id, 1));
    const milestone = STREAK_MILESTONES.includes(value);
    await logActivity({ type: "streak", payload: { streak: value, milestone } });
    return [{ kind: "streak", streak: value, milestone }];
  }
  if (!st.qualified && p.qualifiedDay === today) {
    await db.update(player).set({ qualifiedDay: null }).where(eq(player.id, 1));
  }
  return [];
}

// ─── XP / gold / HP ────────────────────────────────────────────────────────

export async function grantReward(opts: {
  baseXp: number;
  baseGold: number;
  reason: string;
  canCrit?: boolean;
  big?: boolean;
  /** Task carries a custom real-life reward → XP only, no gold. */
  noGold?: boolean;
}): Promise<{ xp: number; gold: number; crit: 1 | 1.5 | 2; events: GameEvent[] }> {
  const p = await getPlayerRow();
  const displayStreak = p.streak + (p.qualifiedDay === dayKey() ? 1 : 0);
  const crit = opts.canCrit ? rollCrit() : 1;
  const mult = streakMultiplier(displayStreak) * crit;
  const xp = Math.max(0, Math.round(opts.baseXp * mult));
  const gold = opts.noGold ? 0 : Math.max(0, Math.round(opts.baseGold * mult * 10) / 10);
  const before = levelFromXp(p.totalXp).level;
  const total = p.totalXp + xp;
  await db
    .update(player)
    .set({ totalXp: total, gold: Math.round((p.gold + gold) * 10) / 10 })
    .where(eq(player.id, 1));

  const events: GameEvent[] = [];
  if (xp > 0 || gold > 0) events.push({ kind: "reward", xp, gold, crit, reason: opts.reason, big: opts.big });
  const after = levelFromXp(total).level;
  if (after > before && after > p.maxLevel) {
    // A new personal-best level: full heal as a reward.
    await db.update(player).set({ hp: p.maxHp, maxLevel: after }).where(eq(player.id, 1));
    await logActivity({ type: "level_up", payload: { level: after } });
    events.push({ kind: "levelUp", level: after });
  }
  return { xp, gold, crit, events };
}

export async function revokeReward(xp: number, gold: number, reason: string): Promise<GameEvent[]> {
  if (xp <= 0 && gold <= 0) return [];
  const p = await getPlayerRow();
  await db
    .update(player)
    .set({
      totalXp: Math.max(0, p.totalXp - xp),
      gold: Math.max(0, Math.round((p.gold - gold) * 10) / 10),
    })
    .where(eq(player.id, 1));
  return [{ kind: "revoke", xp, gold, reason }];
}

export async function applyDamage(hp: number, reason: string): Promise<GameEvent[]> {
  const p = await getPlayerRow();
  const next = p.hp - hp;
  const events: GameEvent[] = [{ kind: "damage", hp, reason }];
  if (next <= 0) {
    // Gentle faint: refill HP, lose 10% gold. Levels are never lost.
    const goldLost = Math.floor(p.gold * 0.1);
    await db
      .update(player)
      .set({ hp: p.maxHp, gold: p.gold - goldLost })
      .where(eq(player.id, 1));
    await logActivity({ type: "fainted", payload: { goldLost } });
    events.push({ kind: "fainted", goldLost });
  } else {
    await db.update(player).set({ hp: next }).where(eq(player.id, 1));
  }
  return events;
}

export async function heal(hp: number, reason: string): Promise<GameEvent[]> {
  const p = await getPlayerRow();
  const next = Math.min(p.maxHp, p.hp + hp);
  await db.update(player).set({ hp: next }).where(eq(player.id, 1));
  return [{ kind: "heal", hp: next - p.hp, reason }];
}

export async function playerDTO(): Promise<PlayerDTO> {
  const p = await getPlayerRow();
  const today = dayKey();
  const st = await dayStats(today);
  const streak = p.streak + (p.qualifiedDay === today ? 1 : 0);
  const lv = levelFromXp(p.totalXp);
  const { countDueReviews } = await import("./reviews");
  const reviewsDue = await countDueReviews(today);
  return {
    username: currentScope().username,
    name: p.name,
    ...lv,
    totalXp: p.totalXp,
    gold: p.gold,
    hp: p.hp,
    maxHp: p.maxHp,
    streak,
    bestStreak: Math.max(p.bestStreak, streak),
    multiplier: streakMultiplier(streak),
    today: {
      day: today,
      focusSec: st.focusSec,
      goalSec: st.goalSec,
      qualified: st.qualified,
      dailiesDue: st.dailiesDue,
      dailiesDone: st.dailiesDone,
      reviewsDue,
    },
  };
}
