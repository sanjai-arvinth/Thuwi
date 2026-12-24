"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect } from "react";

/** Number that rolls smoothly to its new value (XP, gold, streaks). */
export function AnimatedNumber({
  value,
  decimals = 0,
  className,
  format,
}: {
  value: number;
  decimals?: number;
  className?: string;
  format?: (n: number) => string;
}) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => (format ? format(v) : v.toFixed(decimals)));
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.8, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span className={className}>{text}</motion.span>;
}
