"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * A round percentage dial (à la Plane's module progress). The arc animates to `pct`;
 * the number in the middle stays in text colors so it reads in any state.
 */
export function ProgressDial({
  pct,
  size = 56,
  stroke,
  className,
  label = true,
  color,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  className?: string;
  /** Show the % in the middle. */
  label?: boolean;
  color?: string;
}) {
  const w = stroke ?? Math.max(3, Math.round(size / 11));
  const r = (size - w) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(100, Math.max(0, pct));
  const done = p >= 100;
  const arc = color ?? (done ? "var(--color-ok)" : "var(--color-accent-2)");
  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(p)}% complete`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-3)" strokeWidth={w} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={arc}
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - p / 100) }}
          transition={{ type: "spring", stiffness: 90, damping: 20 }}
          style={{ opacity: p === 0 ? 0 : 1 }}
        />
      </svg>
      {label && (
        <span
          className="absolute inset-0 flex items-center justify-center font-mono font-semibold tabular text-fg"
          style={{ fontSize: Math.max(9, Math.round(size * 0.24)) }}
        >
          {Math.round(p)}
          <span className="text-faint" style={{ fontSize: Math.max(7, Math.round(size * 0.14)) }}>
            %
          </span>
        </span>
      )}
    </div>
  );
}
