"use client";

import { AnimatePresence, motion } from "motion/react";
import { Coins, Flame, Heart } from "lucide-react";
import Link from "next/link";
import { usePlayer } from "@/hooks/data";
import { useTodayRank } from "@/hooks/rank";
import { LEAGUES } from "@/lib/ranks";
import { RankBadge } from "./RankBadge";
import { useFx } from "@/stores/fx";
import { cn, formatDuration } from "@/lib/utils";
import { AnimatedNumber } from "../ui/AnimatedNumber";

function Bar({ value, max, color, pulseKey }: { value: number; max: number; color: string; pulseKey: number }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="relative h-1.5 w-16 overflow-hidden rounded-full bg-surface-3 max-lg:hidden">
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ background: color }}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 22 }}
      />
      <motion.div
        key={pulseKey}
        className="absolute inset-0 rounded-full"
        style={{ background: color }}
        initial={{ opacity: pulseKey ? 0.6 : 0 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.8 }}
      />
    </div>
  );
}

/** Today's rank: badge + name, with a thin progress bar toward the next one. */
function RankChip() {
  const r = useTodayRank();
  if (!r) return null;
  const L = LEAGUES[r.rank.league];
  const title = r.next
    ? `Today's rank: ${r.rank.name} · ${r.minsToNext}m more focus to ${r.next.name}`
    : `Today's rank: ${r.rank.name} — the top of the ladder!`;
  return (
    <Link href="/" title={title} className="flex h-7 items-center gap-1.5 rounded-md px-2 hover:bg-surface-2 max-lg:px-1">
      <RankBadge rank={r.rank} size={16} />
      <span className="flex flex-col gap-[3px] max-lg:hidden">
        <span className="text-2xs font-medium leading-none" style={{ color: L.light }}>
          {r.rank.name}
        </span>
        <span className="h-[2px] w-12 overflow-hidden rounded-full bg-surface-3">
          <motion.span
            className="block h-full rounded-full"
            style={{ background: L.color }}
            initial={false}
            animate={{ width: `${r.pct * 100}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 22 }}
          />
        </span>
      </span>
    </Link>
  );
}

export function Hud() {
  const { data: p } = usePlayer();
  const pulse = useFx((s) => s.pulse);
  const floaters = useFx((s) => s.floaters);
  if (!p) return <div className="h-7 w-40 lg:w-80" />;

  const warn = !p.today.qualified;
  const focusMin = Math.floor(p.today.focusSec / 60);
  const goalMin = Math.floor(p.today.goalSec / 60);
  const streakTitle = warn
    ? `Streak at risk — today: ${focusMin}/${goalMin} focus min, ${p.today.dailiesDone}/${p.today.dailiesDue} dailies. Hit either goal to keep the flame.`
    : `Today's goal met · best streak ${p.bestStreak} days · XP ×${p.multiplier.toFixed(2)}`;

  return (
    <div className="flex items-center gap-0.5 lg:gap-1">
      <RankChip />
      {/* Streak */}
      <motion.div
        key={`s${pulse.streak}`}
        initial={pulse.streak ? { scale: 1.25 } : false}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 12 }}
        title={streakTitle}
        className={cn(
          "flex h-7 items-center gap-1.5 rounded-md px-2 tabular max-lg:gap-1 max-lg:px-1",
          warn ? "text-muted hover:bg-surface-2" : "text-flame hover:bg-flame/10",
        )}
      >
        <span className="relative flex">
          <Flame
            className={cn("size-4", warn ? "animate-flicker text-flame/60" : "fill-flame/30 text-flame")}
            strokeWidth={2}
          />
          {warn && <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-warn" />}
        </span>
        <AnimatedNumber value={p.streak} className="font-mono text-xs font-medium" />
        {p.multiplier > 1 && <span className="font-mono text-2xs text-faint max-lg:hidden">×{p.multiplier.toFixed(2)}</span>}
      </motion.div>

      {/* HP */}
      <div className="relative flex h-7 items-center gap-1.5 rounded-md px-2 max-lg:gap-1 max-lg:px-1" title={`Health ${p.hp}/${p.maxHp}`}>
        <Heart className={cn("size-3.5", p.hp / p.maxHp < 0.3 ? "fill-hp text-hp" : "text-hp")} />
        <span className="font-mono text-xs tabular lg:hidden">{Math.round(p.hp)}</span>
        <Bar value={p.hp} max={p.maxHp} color="var(--color-hp)" pulseKey={pulse.hp} />
        <Floaters items={floaters.filter((f) => f.tone === "hp" || f.tone === "heal")} />
      </div>

      {/* Level + XP */}
      <div
        className="relative flex h-7 items-center gap-1.5 rounded-md px-2 max-lg:px-1"
        title={`Level ${p.level} · ${p.xpIntoLevel}/${p.xpForNext} XP · ${p.totalXp} total · today ${formatDuration(p.today.focusSec)} focused`}
      >
        <span className="whitespace-nowrap rounded bg-accent/15 px-1 font-mono text-2xs font-semibold text-xp">LV {p.level}</span>
        <Bar value={p.xpIntoLevel} max={p.xpForNext} color="linear-gradient(90deg,#5e6ad2,#8b93ff)" pulseKey={pulse.xp} />
        <Floaters items={floaters.filter((f) => f.tone === "xp")} />
      </div>

      {/* Gold */}
      <div className="relative flex h-7 items-center gap-1.5 rounded-md px-2 tabular max-lg:gap-1 max-lg:px-1" title="Gold — spend it in the Shop">
        <Coins className="size-3.5 text-gold" />
        <motion.span
          key={`g${pulse.gold}`}
          initial={pulse.gold ? { color: "#e5b54b" } : false}
          animate={{ color: "#e6e6eb" }}
          transition={{ duration: 1 }}
          className="font-mono text-xs"
        >
          <AnimatedNumber value={p.gold} format={(v) => Math.floor(v).toString()} />
        </motion.span>
        <Floaters items={floaters.filter((f) => f.tone === "gold")} />
      </div>
    </div>
  );
}

function Floaters({ items }: { items: { id: number; text: string; tone: string }[] }) {
  const color: Record<string, string> = { xp: "text-xp", gold: "text-gold", hp: "text-hp", heal: "text-ok" };
  return (
    <div className="pointer-events-none absolute inset-x-0 top-full flex justify-center">
      <AnimatePresence>
        {items.map((f) => (
          <motion.span
            key={f.id}
            initial={{ opacity: 0, y: 2, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: 16, scale: 1 }}
            transition={{ duration: 1.3, ease: "easeOut" }}
            className={cn("absolute whitespace-nowrap font-mono text-2xs font-semibold", color[f.tone])}
          >
            {f.text}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
