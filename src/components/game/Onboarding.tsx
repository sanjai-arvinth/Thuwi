"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { useOnboard, usePlayer } from "@/hooks/data";
import { LEAGUES, RANKS } from "@/lib/ranks";
import { cn } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { RankBadge } from "./RankBadge";

const GOALS = [30, 60, 90, 120, 180];
const LADDER = RANKS.filter((r, i) => i === 0 || RANKS[i - 1].league !== r.league);

/** First run: who are you, and how much focus makes a good day? */
export function Onboarding() {
  const { data: p } = usePlayer();
  const onboard = useOnboard();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState(60);
  const open = !!p && !p.name && !onboard.isSuccess;

  const submit = () => {
    if (!name.trim()) return;
    sfx().levelUp();
    onboard.mutate({ name: name.trim(), dailyGoalMin: goal });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-bg/95 p-6 backdrop-blur"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4 } }}
        >
          <motion.form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="w-full max-w-md"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 24, delay: 0.1 }}
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-b from-accent to-[#3f48a8] text-lg font-bold text-white shadow-lg shadow-accent/30">
              T
            </div>
            <h1 className="mt-6 text-2xl font-semibold tracking-tight text-fg">Welcome to Thuwi</h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              Plan your study like a project, track every focus minute, and climb a fresh rank ladder each day — Bronze I to
              Grandmaster at 10 hours.
            </p>

            <label className="mt-7 block text-xs text-muted">What should we call you?</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Your name"
              className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-[14px] text-fg outline-none placeholder:text-faint focus:border-accent/60"
            />

            <div className="mt-5 text-xs text-muted">Daily focus goal (keeps your streak alive)</div>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5">
              {GOALS.map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => {
                    sfx().click();
                    setGoal(g);
                  }}
                  className={cn(
                    "h-8 rounded-md border font-mono text-xs",
                    goal === g ? "border-accent/60 bg-accent/15 text-fg" : "border-line text-muted hover:text-fg-2",
                  )}
                >
                  {g < 60 ? `${g}m` : `${g / 60}h`}
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-lg border border-line-soft bg-surface/60 p-3">
              <div className="mb-2 text-2xs uppercase tracking-wider text-faint">Daily leagues</div>
              <div className="flex items-end justify-between">
                {LADDER.map((r) => (
                  <div key={r.league} className="flex flex-col items-center gap-1" title={`${LEAGUES[r.league].name} from ${r.minMin} min`}>
                    <RankBadge rank={r} size={22} />
                    <span className="font-mono text-[9px] text-faint">{r.minMin < 60 ? `${r.minMin}m` : `${Math.round((r.minMin / 60) * 10) / 10}h`}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!name.trim() || onboard.isPending}
              className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[13px] font-medium text-white hover:bg-[#6b77e0] disabled:opacity-40"
            >
              Start fresh <ArrowRight className="size-4" />
            </button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
