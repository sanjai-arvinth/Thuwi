"use client";

import { motion } from "motion/react";
import { ArrowRight, Check, Flame, Trophy } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { FocusBars, Heatmap, IssuesSolved, ProjectTime, RankHistory } from "@/components/dashboard/charts";
import { RankBadge } from "@/components/game/RankBadge";
import { StatusIcon } from "@/components/issues/icons";
import { RowTimer } from "@/components/timer/InlineTimer";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { useHabits, useIssues, usePlayer, useProjects, useScoreHabit, useStats } from "@/hooks/data";
import { useTodayRank } from "@/hooks/rank";
import { LEAGUES, RANKS } from "@/lib/ranks";
import { cn, formatDuration } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Card({ title, right, children, className }: { title?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface p-4", className)}>
      {title && (
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-fg">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  icon,
  warn,
  children,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ReactNode;
  warn?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-b border-r border-line-soft px-4 py-3.5 last:border-r-0 sm:border-b-0">
      <div className="flex items-center gap-1 text-xs text-muted">
        {icon}
        {label}
      </div>
      <div className="mt-1 font-mono text-xl font-semibold text-fg">{value}</div>
      {sub && <div className={cn("text-2xs", warn ? "text-flame/90" : "text-faint")}>{sub}</div>}
      {children}
    </div>
  );
}

function TodayRankCard({ stats }: { stats?: import("@/lib/types").StatsDTO }) {
  const r = useTodayRank();
  if (!r) return <Card title="Today's rank"><div className="h-40" /></Card>;
  const L = LEAGUES[r.rank.league];
  const leagues = RANKS.filter((x, i) => i === 0 || RANKS[i - 1].league !== x.league);
  return (
    <Card title="Today's rank" right={<span className="text-2xs text-faint">resets at midnight</span>}>
      <div className="flex items-center gap-4">
        <motion.div key={r.rank.index} initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
          <RankBadge rank={r.rank} size={58} glow />
        </motion.div>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold" style={{ color: L.light }}>
            {r.rank.name}
          </div>
          <div className="text-xs text-muted">{formatDuration(r.sec)} focused today</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
            <motion.div className="h-full rounded-full" style={{ background: L.color }} initial={false} animate={{ width: `${r.pct * 100}%` }} />
          </div>
          <div className="mt-1 text-2xs text-faint">
            {r.next ? (
              <>
                <span className="font-mono text-fg-2">{r.minsToNext}m</span> to {r.next.name}
              </>
            ) : (
              "Grandmaster — the top. Legendary."
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between">
        {leagues.map((x) => {
          const reached = r.rank.index >= x.index;
          return (
            <div key={x.league} className={cn("flex flex-col items-center gap-0.5", !reached && "opacity-30 grayscale")} title={`${LEAGUES[x.league].name} · from ${x.minMin} min`}>
              <RankBadge rank={x} size={18} />
              <span className="font-mono text-[9px] text-faint">{x.minMin < 60 ? `${x.minMin}m` : `${Math.round((x.minMin / 60) * 10) / 10}h`}</span>
            </div>
          );
        })}
      </div>
      {stats && (
        <div className="mt-4 border-t border-line-soft pt-3">
          <RankHistory stats={stats} />
        </div>
      )}
    </Card>
  );
}

function FocusCard({ stats, goalSec }: { stats?: import("@/lib/types").StatsDTO; goalSec: number }) {
  const [days, setDays] = useState<7 | 30>(7);
  return (
    <Card
      title={`Focus · last ${days} days`}
      right={
        <div className="flex rounded-md border border-line p-0.5">
          {([7, 30] as const).map((d) => (
            <button
              key={d}
              onClick={() => {
                sfx().click();
                setDays(d);
              }}
              className={cn("h-5 rounded px-2 font-mono text-2xs", days === d ? "bg-surface-3 text-fg" : "text-muted hover:text-fg-2")}
            >
              {d}d
            </button>
          ))}
        </div>
      }
    >
      {stats ? <FocusBars stats={stats} goalSec={goalSec} days={days} /> : <div className="h-36" />}
    </Card>
  );
}

/** True after hydration — the date and greeting depend on the browser's clock and locale. */
const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export default function Dashboard() {
  const mounted = useMounted();
  const { data: player } = usePlayer();
  const { data: stats } = useStats();
  const { data: projects = [] } = useProjects();
  const { data: issues = [] } = useIssues();
  const { data: habits = [] } = useHabits();
  const score = useScoreHabit();
  const select = useUI((s) => s.select);

  const goalSec = player?.today.goalSec ?? 3600;
  const todaySec = player?.today.focusSec ?? 0;
  const inProgress = issues.filter((i) => i.status === "in_progress").sort((a, b) => a.priority - b.priority || b.updatedAt - a.updatedAt);
  const dailies = habits.filter((h) => h.type === "daily" && h.dueToday);
  const qualified = player?.today.qualified;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-muted">
            {mounted ? new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : "\u00a0"}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
            {mounted ? greeting() : "Welcome back"}
            {player?.name ? `, ${player.name}` : ""}.
          </h1>
        </div>
        {player && (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5">
            <Trophy className="size-4 text-xp" />
            <div>
              <div className="text-2xs text-muted">Level</div>
              <div className="font-mono text-lg font-semibold leading-none text-fg">{player.level}</div>
            </div>
            <div className="w-40">
              <div className="mb-1 flex justify-between font-mono text-2xs text-faint">
                <span>
                  <AnimatedNumber value={player.xpIntoLevel} /> XP
                </span>
                <span>{player.xpForNext}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-xp"
                  initial={false}
                  animate={{ width: `${(player.xpIntoLevel / player.xpForNext) * 100}%` }}
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Overview — one joined panel, LeetCode-style */}
      <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Card title="Issues solved" right={<Link href="/issues" className="flex items-center gap-1 text-xs text-muted hover:text-fg">All issues <ArrowRight className="size-3" /></Link>}>
          <IssuesSolved issues={issues} />
        </Card>
        <TodayRankCard stats={stats} />
      </div>

      <section className="mt-3 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-5">
        <Stat label="Focus today" value={formatDuration(todaySec)} sub={`of ${Math.round(goalSec / 60)}m goal`}>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3">
            <motion.div
              className={cn("h-full rounded-full", todaySec >= goalSec ? "bg-ok" : "bg-accent-2")}
              initial={false}
              animate={{ width: `${Math.min(100, (todaySec / goalSec) * 100)}%` }}
            />
          </div>
        </Stat>
        <Stat label="This week" value={stats ? formatDuration(stats.weekSec) : "—"} sub="focused" />
        <Stat
          label="Streak"
          value={
            <span className={cn(qualified ? "text-flame" : "text-fg")}>
              <AnimatedNumber value={player?.streak ?? 0} /> <span className="text-xs font-normal text-muted">days</span>
            </span>
          }
          sub={qualified ? `best ${player?.bestStreak ?? 0}` : "at risk — hit today's goal"}
          warn={!qualified}
          icon={<Flame className={cn("size-3.5", qualified ? "text-flame" : "animate-flicker text-flame/70")} />}
        />
        <Stat label="Done this week" value={<AnimatedNumber value={stats?.doneThisWeek ?? 0} />} sub="issues completed" />
        <Stat label="All-time" value={stats ? formatDuration(stats.totalSec) : "—"} sub={`level ${player?.level ?? 1} · ${player?.totalXp ?? 0} XP`} />
      </section>

      {/* Heatmap */}
      <Card className="mt-3">
        {stats ? <Heatmap stats={stats} goalSec={goalSec} /> : <div className="h-32" />}
      </Card>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Card
            title="Today's dailies"
            right={
              <Link href="/habits" className="flex items-center gap-1 text-xs text-muted hover:text-fg">
                All habits <ArrowRight className="size-3" />
              </Link>
            }
          >
            {dailies.length === 0 && <div className="text-xs text-faint">Nothing due today.</div>}
            <div className="space-y-0.5">
              {dailies.map((h) => (
                <button
                  key={h.id}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    if (h.doneToday) sfx().uncheck();
                    else sfx().check();
                    score.mutate({
                      id: h.id,
                      direction: h.doneToday ? "down" : "up",
                      origin: { x: (r.left + 20) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight },
                    });
                  }}
                  className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-surface-2"
                >
                  <motion.span
                    animate={h.doneToday ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                    className={cn(
                      "flex size-4.5 items-center justify-center rounded-[5px] border-[1.5px]",
                      h.doneToday ? "border-ok bg-ok text-bg" : "border-[#3a3d47]",
                    )}
                  >
                    {h.doneToday && <Check className="size-3" strokeWidth={3} />}
                  </motion.span>
                  <span className={cn("flex-1 text-[13px]", h.doneToday ? "text-muted line-through decoration-faint" : "text-fg")}>{h.title}</span>
                  {h.streak > 0 && (
                    <span className="flex items-center gap-0.5 font-mono text-2xs text-flame">
                      <Flame className="size-3" />
                      {h.streak}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </Card>

          <Card
            title="In progress"
            right={
              <Link href="/issues" className="flex items-center gap-1 text-xs text-muted hover:text-fg">
                All issues <ArrowRight className="size-3" />
              </Link>
            }
          >
            {inProgress.length === 0 && <div className="text-xs text-faint">Nothing in progress — pick something from your backlog.</div>}
            <div className="-mx-1">
              {inProgress.slice(0, 8).map((i) => {
                const p = projects.find((x) => x.id === i.projectId);
                return (
                  <Link
                    key={i.id}
                    href={`/issue/${i.identifier}`}
                    data-issue-id={i.id}
                    onMouseEnter={() => select(i.id)}
                    onMouseLeave={() => select(null)}
                    className="group/row flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] hover:bg-surface-2"
                  >
                    <StatusIcon status={i.status} />
                    <span className="w-14 shrink-0 font-mono text-2xs text-faint">{i.identifier}</span>
                    <span className="min-w-0 flex-1 truncate text-fg">{i.title}</span>
                    {p && <span className="hidden text-2xs text-faint sm:inline" style={{ color: p.color }}>{p.icon}</span>}
                    <RowTimer target={{ issueId: i.id }} totalSec={i.timeSec} className="w-16 justify-end" />
                  </Link>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <FocusCard stats={stats} goalSec={goalSec} />
          <Card title="Time by project · this week">{stats ? <ProjectTime stats={stats} projects={projects} /> : null}</Card>
        </div>
      </div>

      <Card title="Recent activity" className="mt-3">
        <ActivityFeed limit={15} composer={false} showIssue compact />
      </Card>
    </div>
  );
}
