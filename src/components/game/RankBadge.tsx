"use client";

import { useId } from "react";
import { LEAGUES, type Rank } from "@/lib/ranks";
import { cn } from "@/lib/utils";

const TIER_COUNT: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4 };

/** Original shield emblem: league = colour + ornaments, tier = number of chevrons. */
export function RankBadge({ rank, size = 40, className, glow }: { rank: Rank; size?: number; className?: string; glow?: boolean }) {
  const id = useId().replace(/:/g, "");
  const L = LEAGUES[rank.league];
  const chevrons = TIER_COUNT[rank.tier] ?? 0;
  const top = rank.league === "heroic" || rank.league === "master" || rank.league === "grandmaster";
  const fins = rank.league === "platinum" || rank.league === "diamond" || top;

  return (
    <svg
      width={size}
      height={size * 1.12}
      viewBox="0 0 64 72"
      className={cn("shrink-0", className)}
      style={glow ? { filter: `drop-shadow(0 0 ${size / 6}px ${L.color}88)` } : undefined}
      role="img"
      aria-label={rank.name}
    >
      <defs>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={L.light} />
          <stop offset="0.45" stopColor={L.color} />
          <stop offset="1" stopColor={L.dark} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* wings / fins for the upper leagues */}
      {fins && (
        <g fill={L.dark} stroke={L.color} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M8 18 L0 26 L6 30 L1 38 L9 40 L8 30 Z" />
          <path d="M56 18 L64 26 L58 30 L63 38 L55 40 L56 30 Z" />
        </g>
      )}
      {rank.league === "grandmaster" && (
        <g fill={L.color} opacity="0.9">
          <path d="M22 6 L26 0 L29 6 L32 -1 L35 6 L38 0 L42 6 Z" transform="translate(0 2)" />
        </g>
      )}

      {/* shield */}
      <path d="M32 3 L57 12 V35 C57 52 45 63 32 69 C19 63 7 52 7 35 V12 Z" fill={L.dark} />
      <path d="M32 6 L54 14 V35 C54 50 43 60 32 65.5 C21 60 10 50 10 35 V14 Z" fill={`url(#f${id})`} />
      <path d="M32 6 L54 14 V24 C40 26 24 22 10 28 V14 Z" fill={`url(#s${id})`} />

      {/* emblem */}
      {top ? (
        <path
          d="M32 20 L35.6 30.2 L46.4 30.4 L37.8 36.9 L41 47.2 L32 41 L23 47.2 L26.2 36.9 L17.6 30.4 L28.4 30.2 Z"
          fill="#fff"
          fillOpacity="0.92"
          stroke={L.dark}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      ) : (
        <g fill="none" stroke="#fff" strokeOpacity="0.92" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
          {Array.from({ length: chevrons }).map((_, i) => {
            const y = 26 + i * 8 - (chevrons - 1) * 2;
            return <path key={i} d={`M21 ${y} L32 ${y + 6} L43 ${y}`} />;
          })}
        </g>
      )}
      {rank.league === "diamond" && <path d="M32 50 L36 54.5 L32 59 L28 54.5 Z" fill="#fff" fillOpacity="0.85" />}
    </svg>
  );
}
