"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { usePlayer, useSettings } from "@/hooks/data";
import { useLiveFocusSec } from "@/hooks/rank";
import { LEAGUES, RANKS, isLeagueChange, rankIndexFor } from "@/lib/ranks";
import { formatDuration } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useFx } from "@/stores/fx";
import { RankBadge } from "./RankBadge";

/** Per account, so two people sharing a browser don't trip each other's celebrations. */
export const rankStorageKey = (username: string) => `thuwi:rank-celebrated:${username}`;

/**
 * Watches today's live focus time and celebrates every new rank reached today —
 * mid-session too, not only when the timer stops. The high-water mark is kept per
 * day in localStorage so a reload never replays a celebration.
 */
export function RankWatcher() {
  const { data: p } = usePlayer();
  const sec = useLiveFocusSec();
  const day = p?.today.day;
  const user = p?.username;

  useEffect(() => {
    if (sec == null || !day || !user) return;
    const KEY = rankStorageKey(user);
    const idx = rankIndexFor(sec);
    let rec: { day: string; idx: number } | null = null;
    try {
      rec = JSON.parse(localStorage.getItem(KEY) ?? "null");
    } catch {}
    if (!rec || rec.day !== day) {
      // First look today: remember silently (yesterday's climb doesn't carry over).
      localStorage.setItem(KEY, JSON.stringify({ day, idx }));
      return;
    }
    if (idx > rec.idx) {
      localStorage.setItem(KEY, JSON.stringify({ day, idx }));
      useFx.getState().showRankUp({ from: rec.idx, to: idx, focusSec: sec });
    }
  }, [sec, day, user]);

  return null;
}

export function RankUpOverlay() {
  const r = useFx((s) => s.rankUp);
  const levelUp = useFx((s) => s.levelUp);
  const { data: settings } = useSettings();
  const close = () => useFx.getState().showRankUp(null);
  // Wait for a level-up celebration to finish before taking the stage.
  const show = r && levelUp == null ? r : null;
  const from = show ? RANKS[show.from] : null;
  const to = show ? RANKS[show.to] : null;
  const league = !!(from && to && isLeagueChange(from, to));
  const played = useRef<typeof r>(null);

  useEffect(() => {
    if (!show || played.current === show) return;
    played.current = show;
    const slot = league ? "league" : "tier";
    const custom = settings?.sounds[slot];
    const clip = custom ? sfx().playFile(`/api/media/${slot}?v=${encodeURIComponent(custom)}`) : null;
    if (!clip) {
      if (league) sfx().leagueUp();
      else sfx().rankUp();
    }
    if (league && to && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const L = LEAGUES[to.league];
      setTimeout(() => {
        void confetti({ particleCount: 140, spread: 110, startVelocity: 48, origin: { x: 0.5, y: 0.5 }, colors: [L.light, L.color, L.dark, "#ffffff"] });
      }, 2280);
    }
    // Stay on screen for the whole clip (your own sound may be longer), up to 12 s.
    const base = league ? 5600 : 3600;
    let id = setTimeout(close, base);
    const onMeta = () => {
      if (!clip || !Number.isFinite(clip.duration)) return;
      clearTimeout(id);
      id = setTimeout(close, Math.min(12_000, Math.max(base, clip.duration * 1000 + 300)));
    };
    clip?.addEventListener("loadedmetadata", onMeta);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(id);
      clip?.removeEventListener("loadedmetadata", onMeta);
      window.removeEventListener("keydown", onKey);
    };
  }, [show, league, settings, to]);

  return (
    <AnimatePresence>
      {show && from && to && (league ? <LeagueUp key={`l${show.to}`} from={from} to={to} sec={show.focusSec} /> : <TierUp key={`t${show.to}`} from={from} to={to} sec={show.focusSec} />)}
    </AnimatePresence>
  );
}

type P = { from: (typeof RANKS)[number]; to: (typeof RANKS)[number]; sec: number };

/** Rank up inside a league: retro-neon, sunset stripes, italic chrome type. */
function TierUp({ from, to, sec }: P) {
  const L = LEAGUES[to.league];
  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[96] flex items-center justify-center overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
    >
      <div className="absolute inset-0 bg-[#0b0614]/55" />
      {/* sunset band */}
      <motion.div
        className="absolute inset-x-0 top-1/2 h-56 -translate-y-1/2"
        style={{
          background:
            "repeating-linear-gradient(180deg, rgba(255,79,216,.28) 0 6px, transparent 6px 14px), linear-gradient(90deg, transparent, rgba(255,79,216,.35) 20%, rgba(255,166,76,.35) 80%, transparent)",
        }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.45, ease: [0.2, 0.9, 0.3, 1] }}
      />
      <div className="relative flex items-center gap-7">
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 12, delay: 0.15 }}
        >
          <RankBadge rank={to} size={104} glow />
        </motion.div>
        <div>
          <motion.div
            className="text-[64px] font-black italic leading-none tracking-tight"
            style={{
              background: "linear-gradient(180deg, #fff 0%, #ffd1f4 35%, #ff4fd8 60%, #ffa64c 100%)",
              WebkitBackgroundClip: "text",
              color: "transparent",
              filter: "drop-shadow(0 0 18px rgba(0,229,255,.55)) drop-shadow(3px 3px 0 #2a0c3d)",
              transform: "skewX(-8deg)",
              fontFeatureSettings: "normal",
            }}
            initial={{ x: -80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 22, delay: 0.1 }}
          >
            RANK UP
          </motion.div>
          <motion.div
            className="mt-2 flex items-center gap-2 text-lg font-semibold"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
          >
            <span className="text-white/60">{from.name}</span>
            <span className="text-[#00e5ff]">→</span>
            <span style={{ color: L.light }}>{to.name}</span>
          </motion.div>
          <motion.div className="mt-1 text-xs uppercase tracking-[0.3em] text-white/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
            {formatDuration(sec)} focused today
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

/** New league: letterbox bars, light rays, a heavy outlined headline. */
function LeagueUp({ from, to, sec }: P) {
  const L = LEAGUES[to.league];
  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[96] flex items-center justify-center overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
    >
      <motion.div className="absolute inset-0 bg-black/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} />
      {/* letterbox */}
      <motion.div className="absolute inset-x-0 top-0 h-[13vh] bg-black" initial={{ y: "-100%" }} animate={{ y: 0 }} transition={{ duration: 0.5, ease: "easeOut" }} />
      <motion.div className="absolute inset-x-0 bottom-0 h-[13vh] bg-black" initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: 0.5, ease: "easeOut" }} />

      <div className="relative flex flex-col items-center">
        {/* rotating rays */}
        <motion.div
          className="absolute left-1/2 top-[86px] size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background: `repeating-conic-gradient(from 0deg, ${L.color}55 0deg 8deg, transparent 8deg 22deg)`,
            maskImage: "radial-gradient(circle, black 18%, transparent 68%)",
            WebkitMaskImage: "radial-gradient(circle, black 18%, transparent 68%)",
          }}
          initial={{ opacity: 0, rotate: 0, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 90, scale: 1 }}
          transition={{ opacity: { delay: 2.1, duration: 0.4 }, scale: { delay: 2.1, duration: 0.5 }, rotate: { duration: 6, ease: "linear" } }}
        />
        <motion.div
          className="relative"
          initial={{ scale: 3, opacity: 0, rotate: -12 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 180, damping: 13, delay: 2.15 }}
        >
          <RankBadge rank={to} size={150} glow />
        </motion.div>
        <motion.div
          className="relative mt-6 text-center text-[72px] uppercase leading-none"
          style={{
            fontFamily: 'Impact, "Arial Black", "Segoe UI Black", sans-serif',
            // The app's Inter stylistic sets (ss01/cv11) garble Impact's glyphs.
            fontFeatureSettings: "normal",
            color: L.light,
            WebkitTextStroke: "2.5px #000",
            textShadow: "4px 4px 0 #000, 0 0 30px rgba(0,0,0,.6)",
            letterSpacing: "0.02em",
          }}
          initial={{ scale: 1.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 20, delay: 0.35 }}
        >
          LEAGUE UP!
        </motion.div>
        <motion.div
          className="relative mt-3 text-center text-sm font-semibold uppercase tracking-[0.35em] text-white/85"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          Promoted to <span style={{ color: L.color }}>{LEAGUES[to.league].name}</span>
        </motion.div>
        <motion.div className="relative mt-1.5 text-xs text-white/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
          {from.name} → {to.name} · {formatDuration(sec)} focused today
        </motion.div>
      </div>
    </motion.div>
  );
}
