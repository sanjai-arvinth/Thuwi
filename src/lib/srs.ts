/**
 * Spaced repetition — an SM-2 variant with Anki-style buttons, scheduled in whole days.
 * Shared by the server (authoritative) and the client (the "Good · 3d" previews).
 */

export type Rating = 1 | 2 | 3 | 4;

export const RATINGS: { rating: Rating; label: string; key: string; tone: string }[] = [
  { rating: 1, label: "Again", key: "1", tone: "hp" },
  { rating: 2, label: "Hard", key: "2", tone: "flame" },
  { rating: 3, label: "Good", key: "3", tone: "ok" },
  { rating: 4, label: "Easy", key: "4", tone: "accent" },
];

export interface CardState {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
}

export const MIN_EASE = 1.3;
export const MAX_INTERVAL = 730;

const clamp = (n: number) => Math.min(MAX_INTERVAL, Math.max(1, Math.round(n)));

/** The next state for each of the four answers (intervals always Hard < Good < Easy). */
export function previewAll(c: CardState): Record<Rating, CardState> {
  const prev = Math.max(0, c.intervalDays);
  const fresh = c.reps === 0;

  const again: CardState = { ease: Math.max(MIN_EASE, c.ease - 0.2), intervalDays: 1, reps: 0, lapses: c.lapses + 1 };

  const hardI = fresh ? 1 : clamp(Math.max(prev + 1, prev * 1.2));
  const goodI = Math.max(hardI + 1, fresh ? 1 : c.reps === 1 ? Math.max(3, prev + 1) : clamp(prev * c.ease));
  const easyI = Math.max(goodI + 1, fresh ? 4 : clamp(prev * c.ease * 1.3));

  return {
    1: again,
    2: { ease: Math.max(MIN_EASE, c.ease - 0.15), intervalDays: fresh ? 1 : clamp(hardI), reps: c.reps + 1, lapses: c.lapses },
    3: { ease: c.ease, intervalDays: clamp(fresh ? 1 : goodI), reps: c.reps + 1, lapses: c.lapses },
    4: { ease: c.ease + 0.15, intervalDays: clamp(easyI), reps: c.reps + 1, lapses: c.lapses },
  };
}

export function schedule(c: CardState, r: Rating): CardState {
  return previewAll(c)[r];
}

/** "1d", "3d", "2w", "4mo", "1.5y" */
export function formatInterval(days: number): string {
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.round(days / 7)}w`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Math.round((days / 365) * 10) / 10}y`;
}

/** XP for a review: remembering earns more than forgetting, but showing up always counts. */
export const REVIEW_XP: Record<Rating, number> = { 1: 3, 2: 5, 3: 7, 4: 7 };
