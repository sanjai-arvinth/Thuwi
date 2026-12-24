"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { useFx } from "@/stores/fx";

export function LevelUpOverlay() {
  const level = useFx((s) => s.levelUp);
  const close = () => useFx.getState().showLevelUp(null);

  useEffect(() => {
    if (level == null) return;
    const id = setTimeout(close, 3600);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", close);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", close);
    };
  }, [level]);

  return (
    <AnimatePresence>
      {level != null && (
        <motion.div
          // Click-through: celebrating never blocks the keyboard-first flow.
          className="pointer-events-none fixed inset-0 z-[95] flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" />
          <motion.div
            className="relative flex flex-col items-center"
            initial={{ scale: 0.6, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="absolute left-1/2 top-[56px] size-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-xp/50"
                initial={{ scale: 0.6, opacity: 0.9 }}
                animate={{ scale: 2.6, opacity: 0 }}
                transition={{ duration: 1.6, delay: i * 0.35, repeat: Infinity, ease: "easeOut" }}
              />
            ))}
            <div className="relative flex size-28 items-center justify-center rounded-full border border-xp/40 bg-gradient-to-b from-accent/40 to-surface shadow-[0_0_80px_-10px] shadow-accent">
              <motion.span
                className="font-mono text-5xl font-bold text-fg"
                initial={{ scale: 0.3, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 10, delay: 0.15 }}
              >
                {level}
              </motion.span>
            </div>
            <motion.div
              className="mt-6 text-center"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <div className="text-xs font-semibold uppercase tracking-[0.25em] text-xp">Level up</div>
              <div className="mt-1 text-lg font-semibold text-fg">You reached level {level}</div>
              <div className="mt-0.5 text-xs text-muted">HP fully restored · keep going</div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
