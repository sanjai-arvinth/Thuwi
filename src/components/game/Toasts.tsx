"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Coins, Flame, Heart, HeartPulse, Info, Sparkles, Trophy, Zap } from "lucide-react";
import { useFx, type ToastTone } from "@/stores/fx";
import { cn } from "@/lib/utils";

const TONE: Record<ToastTone, { icon: React.ElementType; cls: string; iconCls: string }> = {
  xp: { icon: Sparkles, cls: "border-line", iconCls: "text-xp" },
  crit: { icon: Zap, cls: "border-gold/40 bg-gradient-to-r from-gold/15 to-surface-2", iconCls: "text-gold fill-gold/30" },
  gold: { icon: Coins, cls: "border-line", iconCls: "text-gold" },
  hp: { icon: Heart, cls: "border-hp/30", iconCls: "text-hp" },
  heal: { icon: HeartPulse, cls: "border-ok/30", iconCls: "text-ok" },
  streak: { icon: Flame, cls: "border-flame/40 bg-gradient-to-r from-flame/15 to-surface-2", iconCls: "text-flame fill-flame/30" },
  level: { icon: Trophy, cls: "border-accent/40", iconCls: "text-xp" },
  neutral: { icon: Info, cls: "border-line", iconCls: "text-muted" },
  error: { icon: AlertCircle, cls: "border-hp/30", iconCls: "text-hp" },
};

export function Toasts() {
  const toasts = useFx((s) => s.toasts);
  const dismiss = useFx((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-end gap-2 md:inset-x-auto md:bottom-4 md:right-4 md:w-80">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const tone = TONE[t.tone];
          const Icon = tone.icon;
          const loud = t.tone === "crit" || t.tone === "streak";
          return (
            <motion.button
              key={t.id}
              layout
              onClick={() => dismiss(t.id)}
              initial={{ opacity: 0, y: 16, scale: loud ? 0.8 : 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: loud ? 520 : 420, damping: loud ? 18 : 30 }}
              className={cn(
                "pointer-events-auto flex w-full items-start gap-2.5 rounded-lg border bg-surface-2/95 px-3 py-2.5 text-left shadow-xl shadow-black/40 backdrop-blur-xl",
                tone.cls,
              )}
            >
              <motion.span
                initial={loud ? { rotate: -20, scale: 0.4 } : false}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 12, delay: 0.05 }}
                className="mt-0.5"
              >
                <Icon className={cn("size-4", tone.iconCls)} />
              </motion.span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[13px] font-medium text-fg", loud && "font-semibold")}>{t.title}</span>
                {t.detail && <span className="block truncate text-xs text-muted">{t.detail}</span>}
              </span>
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
