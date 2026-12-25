"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LEAGUES, RANKS, rankFor } from "@/lib/ranks";
import type { IssueDTO, ProjectDTO, StatsDTO } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

/** Sequential single-hue ramp (indigo), dim → bright on the dark surface. Step 0 = no activity. */
const RAMP = ["#1a1b22", "#262b55", "#36408a", "#4c58c0", "#7c86f0"];

function level(focusSec: number, completions: number, goalSec: number) {
  const score = focusSec + completions * 600; // a completion ≈ 10 focus minutes
  if (score <= 0) return 0;
  if (score < goalSec * 0.5) return 1;
  if (score < goalSec) return 2;
  if (score < goalSec * 2) return 3;
  return 4;
}

function fmtDay(day: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { ...opts, timeZone: "UTC" });
}

type Tip = { x: number; y: number; title: string; lines: string[] } | null;

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-full rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-xs shadow-xl shadow-black/40"
      style={{ left: tip.x, top: tip.y - 8 }}
    >
      <div className="font-medium text-fg">{tip.title}</div>
      {tip.lines.map((l) => (
        <div key={l} className="text-muted">
          {l}
        </div>
      ))}
    </div>
  );
}

/** Active days (any focus or completion), the longest run of them, and the year's focus. */
export function heatmapSummary(stats: StatsDTO) {
  let activeDays = 0;
  let run = 0;
  let maxStreak = 0;
  let yearSec = 0;
  for (const h of stats.heatmap.slice(-365)) {
    yearSec += h.focusSec;
    if (h.focusSec > 0 || h.completions > 0) {
      activeDays++;
      run++;
      maxStreak = Math.max(maxStreak, run);
    } else run = 0;
  }
  return { activeDays, maxStreak, yearSec };
}

/** GitHub-style contribution graph: 53 weeks × 7 days, Monday-first rows. */
export function Heatmap({ stats, goalSec }: { stats: StatsDTO; goalSec: number }) {
  const [tip, setTip] = useState<Tip>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // Recent weeks are what matter: on narrow screens start scrolled to today.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [stats.heatmap.length]);

  const { weeks, months } = useMemo(() => {
    const days = stats.heatmap.slice(-53 * 7);
    // Pad the front so column 0 starts on a Monday.
    const first = days[0];
    const [y, m, d] = first.day.split("-").map(Number);
    const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    const padded: (StatsDTO["heatmap"][number] | null)[] = [...Array(wd).fill(null), ...days];
    const weeks: (typeof padded)[] = [];
    for (let i = 0; i < padded.length; i += 7) weeks.push(padded.slice(i, i + 7));
    const months: { col: number; label: string }[] = [];
    let last = "";
    weeks.forEach((w, col) => {
      const firstReal = w.find(Boolean);
      if (!firstReal) return;
      const mo = firstReal.day.slice(0, 7);
      if (mo !== last && firstReal.day.slice(8) <= "07") {
        months.push({ col, label: fmtDay(firstReal.day, { month: "short" }) });
        last = mo;
      }
    });
    return { weeks, months };
  }, [stats.heatmap]);

  const { activeDays, maxStreak, yearSec } = useMemo(() => heatmapSummary(stats), [stats]);
  const CELL = 11;
  const GAP = 3;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="text-[13px] text-muted">
          <span className="font-mono text-lg font-semibold text-fg">{formatDuration(yearSec)}</span> focused in the past year
        </div>
        <div className="flex gap-5 text-xs text-muted">
          <span>
            Total active days: <b className="font-mono font-medium text-fg">{activeDays}</b>
          </span>
          <span>
            Max streak: <b className="font-mono font-medium text-fg">{maxStreak}</b>
          </span>
        </div>
      </div>
      <div ref={scroller} className="overflow-x-auto pb-1">
        <div className="inline-block">
          <div className="relative mb-1.5 ml-7 h-3 text-2xs text-faint">
            {months.map((m) => (
              <span key={m.col} className="absolute" style={{ left: m.col * (CELL + GAP) }}>
                {m.label}
              </span>
            ))}
          </div>
          <div className="flex">
            <div className="mr-1.5 flex w-5.5 flex-col text-2xs text-faint" style={{ gap: GAP }}>
              {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => (
                <span key={i} style={{ height: CELL, lineHeight: `${CELL}px` }}>
                  {d}
                </span>
              ))}
            </div>
            <div className="flex" style={{ gap: GAP }} onMouseLeave={() => setTip(null)} role="grid" aria-label="Daily study activity, last 12 months">
              {weeks.map((w, ci) => (
                <div key={ci} className="flex flex-col" style={{ gap: GAP }}>
                  {w.map((d, ri) =>
                    d ? (
                      <motion.span
                        key={d.day}
                        role="gridcell"
                        aria-label={`${d.day}: ${Math.round(d.focusSec / 60)} focus minutes, ${d.completions} completions`}
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: Math.min(0.6, ci * 0.008), duration: 0.25 }}
                        onMouseEnter={(e) => {
                          const r = (e.target as HTMLElement).getBoundingClientRect();
                          setTip({
                            x: r.left + r.width / 2,
                            y: r.top,
                            title: fmtDay(d.day),
                            lines: [
                              d.focusSec ? `${formatDuration(d.focusSec)} focused · ${rankFor(d.focusSec).name}` : "No focus time",
                              ...(d.completions ? [`${d.completions} completion${d.completions > 1 ? "s" : ""}`] : []),
                            ],
                          });
                        }}
                        className={cn("rounded-[3px] hover:ring-1 hover:ring-fg-2/60", d.day === stats.today && "ring-1 ring-accent-2/70")}
                        style={{ width: CELL, height: CELL, background: RAMP[level(d.focusSec, d.completions, goalSec)] }}
                      />
                    ) : (
                      <span key={`x${ri}`} style={{ width: CELL, height: CELL }} />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-2xs text-faint">
        <span>{formatDuration(stats.totalSec)} focused all-time</span>
        <span className="flex items-center gap-1">
          Less
          {RAMP.map((c) => (
            <span key={c} className="size-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
      <Tooltip tip={tip} />
    </div>
  );
}

/** Focus minutes per day (7 or 30 days) with the daily-goal reference line. */
export function FocusBars({ stats, goalSec, days = 7 }: { stats: StatsDTO; goalSec: number; days?: 7 | 30 }) {
  const [tip, setTip] = useState<Tip>(null);
  const H = 120;
  const series = stats.heatmap.slice(-days);
  const max = Math.max(goalSec * 1.25, ...series.map((d) => d.focusSec), 1);
  const goalY = H - (goalSec / max) * H;
  const wide = days === 7;
  const total = series.reduce((a, d) => a + d.focusSec, 0);
  const met = series.filter((d) => d.focusSec >= goalSec).length;
  return (
    <div className="relative" onMouseLeave={() => setTip(null)}>
      <div className="mb-3 flex gap-4 text-2xs text-muted">
        <span>
          <b className="font-mono text-xs font-medium text-fg">{formatDuration(total)}</b> total
        </span>
        <span>
          <b className="font-mono text-xs font-medium text-fg">{formatDuration(Math.round(total / days))}</b> / day avg
        </span>
        <span>
          goal met <b className="font-mono text-xs font-medium text-fg">{met}</b>/{days}
        </span>
      </div>
      <div className="relative" style={{ height: H }}>
        <div className="absolute inset-x-0 border-t border-dashed border-line" style={{ top: goalY }} />
        <span className="absolute right-0 -translate-y-full pb-0.5 text-2xs text-faint" style={{ top: goalY }}>
          goal {Math.round(goalSec / 60)}m
        </span>
        <div className="absolute inset-x-0 bottom-0 border-t border-line" />
        <div className={cn("absolute inset-0 flex items-end px-1", wide ? "gap-[2px]" : "gap-[2px]")}>
          {series.map((d, i) => {
            const h = (d.focusSec / max) * H;
            const isToday = d.day === stats.today;
            const ok = d.focusSec >= goalSec;
            return (
              <div
                key={d.day}
                className="group relative flex h-full flex-1 cursor-default items-end justify-center"
                onMouseEnter={(e) => {
                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setTip({
                    x: r.left + r.width / 2,
                    y: r.bottom - Math.max(h, 2),
                    title: fmtDay(d.day),
                    lines: [`${formatDuration(d.focusSec)} focused${ok ? " · goal met" : ""}`, ...(d.focusSec ? [rankFor(d.focusSec).name] : [])],
                  });
                }}
              >
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: Math.max(d.focusSec ? 3 : 0, h) }}
                  transition={{ type: "spring", stiffness: 160, damping: 22, delay: Math.min(0.4, i * (wide ? 0.04 : 0.012)) }}
                  className={cn(
                    "w-full rounded-t-[4px] transition-colors",
                    wide ? "max-w-7" : "max-w-3 rounded-t-[3px]",
                    isToday ? "bg-accent-2" : "bg-accent/55 group-hover:bg-accent/80",
                  )}
                />
                {isToday && d.focusSec > 0 && (
                  <span className="absolute whitespace-nowrap font-mono text-2xs text-fg-2" style={{ bottom: h + 4 }}>
                    {Math.round(d.focusSec / 60)}m
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex gap-[2px] px-1 text-center text-2xs text-faint">
        {series.map((d, i) => (
          <span key={d.day} className={cn("flex-1 whitespace-nowrap", d.day === stats.today && "text-fg-2")}>
            {wide ? fmtDay(d.day, { weekday: "narrow" }) : i % 5 === 4 || d.day === stats.today ? Number(d.day.slice(8)) : ""}
          </span>
        ))}
      </div>
      <Tooltip tip={tip} />
    </div>
  );
}

/** Priority slots, validated for CVD + contrast on the dark surface (fixed order). */
export const PRIORITY_COLORS: Record<number, string> = { 1: "#e76624", 2: "#338ced", 3: "#00a888", 4: "#d28e05", 0: "#4a4e59" };
const PRIORITY_ROWS = [
  { p: 1, label: "Urgent" },
  { p: 2, label: "High" },
  { p: 3, label: "Medium" },
  { p: 4, label: "Low" },
  { p: 0, label: "No priority" },
];

/** LeetCode-style "solved" ring: done / total, the arc split by priority, with a direct-labelled breakdown. */
export function IssuesSolved({ issues }: { issues: IssueDTO[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const live = issues.filter((i) => i.status !== "canceled");
  const rows = PRIORITY_ROWS.map((r) => {
    const all = live.filter((i) => i.priority === r.p);
    return { ...r, total: all.length, done: all.filter((i) => i.status === "done").length };
  }).filter((r) => r.total > 0 || r.p !== 0);
  const total = live.length;
  const done = live.filter((i) => i.status === "done").length;
  const inProgress = live.filter((i) => i.status === "in_progress").length;

  const S = 132;
  const R = 56;
  const C = 2 * Math.PI * R;
  const GAP = total > 0 ? 3 : 0;
  let offset = 0;
  const arcs = rows
    .filter((r) => r.done > 0)
    .map((r) => {
      const len = total ? (r.done / total) * C : 0;
      const arc = { p: r.p, len: Math.max(0, len - GAP), offset };
      offset += len;
      return arc;
    });
  const shown = hover != null ? rows.find((r) => r.p === hover) : null;

  return (
    <div className="flex items-center gap-6 max-[420px]:flex-col max-[420px]:items-stretch max-[420px]:gap-4">
      <div className="relative shrink-0 max-[420px]:self-center" style={{ width: S, height: S }}>
        <svg width={S} height={S} className="-rotate-90">
          <circle cx={S / 2} cy={S / 2} r={R} fill="none" stroke="#23252e" strokeWidth="7" />
          {arcs.map((a, i) => (
            <motion.circle
              key={a.p}
              cx={S / 2}
              cy={S / 2}
              r={R}
              fill="none"
              stroke={PRIORITY_COLORS[a.p]}
              strokeWidth={hover === a.p ? 9 : 7}
              strokeLinecap="round"
              strokeDasharray={`${a.len} ${C}`}
              initial={{ strokeDashoffset: C, opacity: 0 }}
              animate={{ strokeDashoffset: -a.offset, opacity: hover == null || hover === a.p ? 1 : 0.3 }}
              transition={{ type: "spring", stiffness: 70, damping: 18, delay: i * 0.08 }}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-mono text-2xl font-semibold leading-none text-fg">
            {shown ? shown.done : done}
            <span className="text-sm font-normal text-faint">/{shown ? shown.total : total}</span>
          </div>
          <div className="mt-1 text-2xs text-muted">{shown ? shown.label : "Solved"}</div>
          {!shown && inProgress > 0 && <div className="mt-0.5 text-2xs text-faint">{inProgress} in progress</div>}
        </div>
      </div>
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5 max-[420px]:grid-cols-2 sm:grid-cols-2">
        {rows.map((r) => (
          <div
            key={r.p}
            onMouseEnter={() => setHover(r.p)}
            onMouseLeave={() => setHover(null)}
            className="rounded-lg bg-surface-2 px-3 py-2 transition-colors hover:bg-surface-3"
          >
            <div className="flex items-center gap-1.5 text-2xs">
              <span className="size-2 rounded-full" style={{ background: PRIORITY_COLORS[r.p] }} />
              <span className="text-fg-2">{r.label}</span>
            </div>
            <div className="mt-0.5 font-mono text-[13px] text-fg">
              {r.done}
              <span className="text-faint">/{r.total}</span>
            </div>
          </div>
        ))}
        {total === 0 && <div className="col-span-2 text-xs text-faint">Create issues in a project — finishing them fills this ring.</div>}
      </div>
    </div>
  );
}

/** Daily rank for the last 30 days: bar height = rank on the ladder, colour = league. */
export function RankHistory({ stats }: { stats: StatsDTO }) {
  const [tip, setTip] = useState<Tip>(null);
  const series = stats.heatmap.slice(-30);
  const H = 44;
  const top = RANKS.length - 1;
  const best = series.reduce<{ day: string; sec: number } | null>((b, d) => (d.focusSec > (b?.sec ?? 0) ? { day: d.day, sec: d.focusSec } : b), null);
  return (
    <div onMouseLeave={() => setTip(null)}>
      <div className="flex items-end gap-[2px]" style={{ height: H }}>
        {series.map((d) => {
          const r = rankFor(d.focusSec);
          const h = d.focusSec ? 4 + (r.index / top) * (H - 4) : 2;
          return (
            <div
              key={d.day}
              className="flex h-full flex-1 items-end"
              onMouseEnter={(e) => {
                const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
                setTip({ x: b.left + b.width / 2, y: b.bottom - h, title: fmtDay(d.day), lines: [d.focusSec ? `${r.name} · ${formatDuration(d.focusSec)}` : "No focus"] });
              }}
            >
              <motion.div
                className={cn("w-full rounded-t-[2px]", d.day === stats.today && "ring-1 ring-fg-2/50")}
                style={{ background: d.focusSec ? LEAGUES[r.league].color : "#23252e" }}
                initial={{ height: 0 }}
                animate={{ height: h }}
                transition={{ type: "spring", stiffness: 160, damping: 22 }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-2xs text-faint">
        <span>30 days ago</span>
        {best && (
          <span>
            Best: <span className="text-fg-2">{rankFor(best.sec).name}</span> · {fmtDay(best.day, { month: "short", day: "numeric" })}
          </span>
        )}
        <span>today</span>
      </div>
      <Tooltip tip={tip} />
    </div>
  );
}

/** Horizontal bars, directly labelled with project name + time (colour is never the only cue). */
export function ProjectTime({ stats, projects }: { stats: StatsDTO; projects: ProjectDTO[] }) {
  const rows = stats.projectWeek
    .map((r) => ({ ...r, p: projects.find((p) => p.id === r.projectId) }))
    .filter((r) => r.p)
    .sort((a, b) => b.sec - a.sec);
  const max = Math.max(1, ...rows.map((r) => r.sec));
  if (rows.length === 0) return <div className="py-6 text-center text-xs text-faint">No focus time logged this week yet.</div>;
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => (
        <div key={r.projectId} title={`${r.p!.name}: ${formatDuration(r.sec)} this week`}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-fg-2">
              <span style={{ color: r.p!.color }}>{r.p!.icon}</span> {r.p!.name}
            </span>
            <span className="font-mono text-muted">{formatDuration(r.sec)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-3">
            <motion.div
              className="h-full rounded-full"
              style={{ background: r.p!.color }}
              initial={{ width: 0 }}
              animate={{ width: `${(r.sec / max) * 100}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 20, delay: i * 0.05 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
