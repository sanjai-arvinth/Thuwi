import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { dayKey } from "@/lib/day";
import { createBackup } from "./backup";

const { player, settings, rewards } = schema;

/** Tables in delete-safe order (children first). Uploaded media is kept. */
const WIPE_ORDER = [
  "review_logs",
  "reviews",
  "issue_labels",
  "treats",
  "habit_logs",
  "activities",
  "time_entries",
  "active_timer",
  "habits",
  "issues",
  "modules",
  "labels",
  "projects",
  "rewards",
  "player",
  "settings",
] as const;

/** Start over: snapshot everything first, then empty every table. */
export async function resetEverything() {
  const backup = await createBackup("pre-reset");
  for (const t of WIPE_ORDER) await db.run(sql.raw(`delete from ${t}`));
  await db.run(sql.raw(`delete from sqlite_sequence where name in (${WIPE_ORDER.map((t) => `'${t}'`).join(",")})`)).catch(() => {});
  await db.run(sql.raw("vacuum"));
  return { backup: backup?.file ?? null };
}

/** Onboarding: name the player, set the goal, and stock the shop with a potion. */
export async function onboard(input: { name: string; dailyGoalMin?: number }) {
  await db.insert(player).values({ id: 1, lastCronDay: dayKey() }).onConflictDoNothing();
  await db.update(player).set({ name: input.name.trim() }).where(eq(player.id, 1));
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  if (input.dailyGoalMin) await db.update(settings).set({ dailyGoalMin: input.dailyGoalMin }).where(eq(settings.id, 1));
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(rewards);
  if (Number(n) === 0) {
    await db.insert(rewards).values([
      { title: "Health potion", notes: "Restores 15 HP", icon: "🧪", cost: 25, kind: "potion", sortOrder: 0 },
      { title: "30 min guilt-free break", icon: "😴", cost: 40, sortOrder: 1 },
    ]);
  }
}

/** Everything as readable JSON (uploaded sound files are listed, not embedded). */
export async function exportAll() {
  const out: Record<string, unknown> = { app: "thuwi", exportedAt: new Date().toISOString(), version: 3 };
  for (const t of [...WIPE_ORDER].reverse()) {
    out[t] = (await db.run(sql.raw(`select * from ${t}`))).rows;
  }
  out.media = (await db.run(sql.raw("select slot, mime, name, length(data) as bytes, updated_at from media"))).rows;
  return out;
}
