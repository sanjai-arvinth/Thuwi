/**
 * Daily focus ranks — a fresh climb every day, Bronze I at 0 minutes up to
 * Grandmaster at 10 hours. Moving up a tier inside a league (Silver I → II) is a
 * "rank up"; crossing into a new league (Silver → Gold) is a "league up".
 */

export type League = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "heroic" | "master" | "grandmaster";

export interface LeagueMeta {
  name: string;
  /** Main badge colour + a lighter highlight and a darker rim. */
  color: string;
  light: string;
  dark: string;
}

export const LEAGUES: Record<League, LeagueMeta> = {
  bronze: { name: "Bronze", color: "#c27c4e", light: "#f0b48a", dark: "#6b3d22" },
  silver: { name: "Silver", color: "#a9b4c2", light: "#e9eef5", dark: "#56606e" },
  gold: { name: "Gold", color: "#e5b54b", light: "#ffe7a3", dark: "#8a5f12" },
  platinum: { name: "Platinum", color: "#4fc4b6", light: "#b5f5ec", dark: "#1d6b62" },
  diamond: { name: "Diamond", color: "#7aa2ff", light: "#d3e0ff", dark: "#2b448f" },
  heroic: { name: "Heroic", color: "#e5484d", light: "#ffb3b5", dark: "#7a1519" },
  master: { name: "Master", color: "#b072ff", light: "#e6ccff", dark: "#52228f" },
  grandmaster: { name: "Grandmaster", color: "#ffb224", light: "#fff1c2", dark: "#9c3c00" },
};

export interface Rank {
  index: number;
  league: League;
  /** Roman tier inside the league ("" for single-tier leagues). */
  tier: string;
  name: string;
  /** Focus minutes needed today to reach this rank. */
  minMin: number;
}

const LADDER: [League, string, number][] = [
  ["bronze", "I", 0],
  ["bronze", "II", 25],
  ["bronze", "III", 50],
  ["silver", "I", 75],
  ["silver", "II", 100],
  ["silver", "III", 125],
  ["gold", "I", 150],
  ["gold", "II", 175],
  ["gold", "III", 200],
  ["gold", "IV", 225],
  ["platinum", "I", 255],
  ["platinum", "II", 285],
  ["platinum", "III", 315],
  ["platinum", "IV", 345],
  ["diamond", "I", 380],
  ["diamond", "II", 415],
  ["diamond", "III", 450],
  ["diamond", "IV", 485],
  ["heroic", "", 520],
  ["master", "", 560],
  ["grandmaster", "", 600],
];

export const RANKS: Rank[] = LADDER.map(([league, tier, minMin], index) => ({
  index,
  league,
  tier,
  minMin,
  name: tier ? `${LEAGUES[league].name} ${tier}` : LEAGUES[league].name,
}));

export function rankIndexFor(focusSec: number) {
  const min = focusSec / 60;
  let i = 0;
  while (i + 1 < RANKS.length && min >= RANKS[i + 1].minMin) i++;
  return i;
}

export function rankFor(focusSec: number): Rank {
  return RANKS[rankIndexFor(focusSec)];
}

/** Current rank, the next one, and how far along the way you are. */
export function rankProgress(focusSec: number) {
  const rank = rankFor(focusSec);
  const next = RANKS[rank.index + 1] ?? null;
  const min = focusSec / 60;
  const pct = next ? (min - rank.minMin) / (next.minMin - rank.minMin) : 1;
  const minsToNext = next ? Math.max(0, Math.ceil(next.minMin - min)) : 0;
  return { rank, next, pct: Math.max(0, Math.min(1, pct)), minsToNext };
}

export function isLeagueChange(from: Rank, to: Rank) {
  return from.league !== to.league;
}
