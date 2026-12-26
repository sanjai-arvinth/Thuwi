import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, dayKey } from "@/lib/day";
import { GOLD_RATIO } from "@/lib/game";
import { REVIEW_XP, RATINGS, schedule, type Rating } from "@/lib/srs";
import type { GameEvent, ReviewCardDTO, ReviewsDTO } from "@/lib/types";
import type { Status } from "@/lib/constants";
import { getSettingsRow, grantReward, logActivity } from "./game";

const { reviews, reviewLogs, issues } = schema;

export async function countDueReviews(today = dayKey()): Promise<number> {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(reviews)
    .where(and(lte(reviews.dueDay, today), eq(reviews.suspended, false)));
  return Number(n);
}

export async function listReviews(): Promise<ReviewsDTO> {
  const today = dayKey();
  const { issuePrefix } = await getSettingsRow();
  const rows = await db
    .select({ r: reviews, i: { number: issues.number, title: issues.title, status: issues.status, projectId: issues.projectId, moduleId: issues.moduleId } })
    .from(reviews)
    .innerJoin(issues, eq(reviews.issueId, issues.id))
    .orderBy(asc(reviews.dueDay), asc(reviews.id));

  const cards: ReviewCardDTO[] = rows.map(({ r, i }) => ({
    issueId: r.issueId,
    identifier: `${issuePrefix}-${i.number}`,
    title: i.title,
    status: i.status as Status,
    projectId: i.projectId,
    moduleId: i.moduleId,
    ease: r.ease,
    intervalDays: r.intervalDays,
    reps: r.reps,
    lapses: r.lapses,
    dueDay: r.dueDay,
    lastReviewedAt: r.lastReviewedAt,
    suspended: r.suspended,
    createdAt: r.createdAt,
  }));

  const active = cards.filter((c) => !c.suspended);
  const forecast = Array.from({ length: 14 }, (_, k) => {
    const day = addDays(today, k);
    return { day, n: active.filter((c) => (k === 0 ? c.dueDay <= today : c.dueDay === day)).length };
  });

  const [{ n: reviewedToday }] = await db.select({ n: sql<number>`count(*)` }).from(reviewLogs).where(eq(reviewLogs.day, today));
  const [ret] = await db
    .select({ all: sql<number>`count(*)`, ok: sql<number>`sum(case when ${reviewLogs.rating} > 1 then 1 else 0 end)` })
    .from(reviewLogs)
    .where(gte(reviewLogs.day, addDays(today, -30)));

  return {
    today,
    cards,
    stats: {
      due: forecast[0].n,
      reviewedToday: Number(reviewedToday),
      retention: Number(ret?.all ?? 0) > 0 ? Math.round((Number(ret.ok) / Number(ret.all)) * 100) : null,
      total: active.length,
      forecast,
    },
  };
}

/** Put an issue on the revision schedule (first review tomorrow, or on `firstDay`). */
export async function addReview(issueId: number, opts: { firstDay?: string } = {}) {
  const issue = await db.query.issues.findFirst({ where: eq(issues.id, issueId) });
  if (!issue) throw new Error("Issue not found");
  const existing = await db.query.reviews.findFirst({ where: eq(reviews.issueId, issueId) });
  const dueDay = opts.firstDay ?? addDays(dayKey(), 1);
  if (existing) {
    if (existing.suspended) await db.update(reviews).set({ suspended: false, dueDay }).where(eq(reviews.id, existing.id));
    return;
  }
  await db.insert(reviews).values({ issueId, dueDay });
  await logActivity({ type: "review_added", issueId, projectId: issue.projectId, payload: { dueDay } });
}

export async function removeReview(issueId: number) {
  const issue = await db.query.issues.findFirst({ where: eq(issues.id, issueId) });
  const n = await db.delete(reviews).where(eq(reviews.issueId, issueId)).returning();
  if (n.length && issue) await logActivity({ type: "review_removed", issueId, projectId: issue.projectId });
}

export async function updateReview(issueId: number, patch: { suspended?: boolean; dueDay?: string }) {
  await db.update(reviews).set(patch).where(eq(reviews.issueId, issueId));
}

/** Answer a review: reschedule, log it, and pay a little XP. */
export async function rateReview(issueId: number, rating: Rating): Promise<{ events: GameEvent[]; dueDay: string; intervalDays: number }> {
  const card = await db.query.reviews.findFirst({ where: eq(reviews.issueId, issueId) });
  if (!card) throw new Error("This issue isn't on the review schedule");
  const issue = await db.query.issues.findFirst({ where: eq(issues.id, issueId) });
  const today = dayKey();
  const next = schedule(card, rating);
  const dueDay = addDays(today, next.intervalDays);
  await db
    .update(reviews)
    .set({ ...next, dueDay, lastReviewedAt: Date.now(), suspended: false })
    .where(eq(reviews.id, card.id));

  const { issuePrefix } = await getSettingsRow();
  const ident = issue ? `${issuePrefix}-${issue.number}` : "issue";
  const base = REVIEW_XP[rating];
  const r = await grantReward({ baseXp: base, baseGold: base * GOLD_RATIO, reason: `Reviewed ${ident}` });
  await db.insert(reviewLogs).values({ issueId, rating, intervalDays: next.intervalDays, xp: r.xp, day: today });
  await logActivity({
    type: "review",
    issueId,
    projectId: issue?.projectId ?? null,
    payload: { rating, label: RATINGS[rating - 1].label, intervalDays: next.intervalDays, dueDay, xp: r.xp },
  });
  return { events: r.events, dueDay, intervalDays: next.intervalDays };
}
