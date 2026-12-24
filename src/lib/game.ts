/** Pure game formulas — shared by server (authoritative) and client (display). */
import type { Priority } from "./constants";

/** XP needed to go from `level` to `level + 1` (Habitica-flavoured curve, rounded to 10). */
export function xpToNext(level: number): number {
  return Math.round((0.25 * level * level + 10 * level + 139.75) / 10) * 10;
}

export function levelFromXp(totalXp: number) {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpToNext(level)) {
    remaining -= xpToNext(level);
    level++;
  }
  return { level, xpIntoLevel: remaining, xpForNext: xpToNext(level) };
}

/** Each streak day adds +2.5% XP, capped at +50% (20 days). */
export function streakMultiplier(streak: number): number {
  return 1 + Math.min(Math.max(streak, 0), 20) * 0.025;
}

export const ISSUE_BASE_XP: Record<Priority, number> = { 1: 40, 2: 30, 3: 20, 4: 12, 0: 10 };

/** XP per focused minute, gold per focused minute. */
export const FOCUS_XP_PER_MIN = 1;
export const FOCUS_GOLD_PER_MIN = 0.2;
export const POMODORO_BONUS_XP = 10;
export const POMODORO_BONUS_GOLD = 2;

export const HABIT_BASE_XP = 8;
export const DAILY_BASE_XP = 12;
export const TODO_BASE_XP = 10;
export const GOLD_RATIO = 0.2;

/** Variable reward: ~13% chance of a critical hit. 3% → 2×, 10% → 1.5×. */
export function rollCrit(rand = Math.random()): 1 | 1.5 | 2 {
  if (rand < 0.03) return 2;
  if (rand < 0.13) return 1.5;
  return 1;
}
