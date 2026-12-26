"use client";

import { AnimatePresence, motion } from "motion/react";
import { Boxes, Brain, ChevronRight, ExternalLink, Eye, Pause, Play, Plus, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { IssuePicker } from "@/components/issues/pickers";
import { StatusIcon } from "@/components/issues/icons";
import { Markdown } from "@/components/ui/Markdown";
import { PageHeader } from "@/components/ui/PageHeader";
import { useIssue, useIssues, useModules, useProjects, useReviewMutations, useReviews } from "@/hooks/data";
import { useTouch } from "@/hooks/media";
import { formatInterval, previewAll, RATINGS, type Rating } from "@/lib/srs";
import type { ReviewCardDTO, ReviewsDTO } from "@/lib/types";
import { cn, formatDay, isTypingTarget, relDay, timeAgo } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";

export default function ReviewsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-faint">Loading…</div>}>
      <Reviews />
    </Suspense>
  );
}

function Reviews() {
  const params = useSearchParams();
  const focusId = Number(params.get("issue")) || null;
  const { data, isLoading } = useReviews();
  const { data: issues = [] } = useIssues();
  const { data: projects = [] } = useProjects();
  const { add } = useReviewMutations();
  const [tab, setTab] = useState<"due" | "all">("due");
  const [focus, setFocus] = useState<number | null>(focusId);
  const onSchedule = new Set(data?.cards.map((c) => c.issueId));

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        right={
          <IssuePicker
            issues={issues.filter((i) => !onSchedule.has(i.id))}
            projects={projects}
            value={[]}
            onChange={(ids) => {
              if (!ids[0]) return;
              sfx().pop();
              add.mutate({ issueId: ids[0] });
            }}
            placeholder="Add an issue to review…"
            trigger={(p) => (
              <button {...p} className="flex h-7 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-[#6b77e0]">
                <Plus className="size-3.5" /> <span className="max-sm:hidden">Add issue</span>
              </button>
            )}
          />
        }
      >
        <Brain className="size-4 text-accent-2" />
        <span className="font-medium text-fg">Reviews</span>
        <div className="ml-2 flex h-7 items-center rounded-md p-0.5">
          {(
            [
              ["due", `Due${data ? ` · ${data.stats.due}` : ""}`],
              ["all", `All cards${data ? ` · ${data.stats.total}` : ""}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={cn("h-6 whitespace-nowrap rounded px-2.5 text-xs max-sm:px-1.5", tab === k ? "bg-surface-3 text-fg" : "text-muted hover:text-fg-2")}
            >
              {label}
            </button>
          ))}
        </div>
      </PageHeader>

      {isLoading || !data ? (
        <div className="p-6 text-faint">Loading…</div>
      ) : (
        <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-6 py-6 max-sm:px-3 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {tab === "due" ? (
              <Session data={data} focusId={focus} onFocusUsed={() => setFocus(null)} />
            ) : (
              <CardList
                data={data}
                onReview={(id) => {
                  setFocus(id);
                  setTab("due");
                }}
              />
            )}
          </div>
          <aside className="space-y-3">
            <StatTiles data={data} />
            <Forecast data={data} />
            <div className="rounded-xl border border-line bg-surface p-4 text-2xs leading-relaxed text-faint">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-fg-2">
                <Sparkles className="size-3.5 text-accent-2" /> How it works
              </div>
              Try to recall what you learned, then reveal your notes and be honest: <b className="text-fg-2">Again</b> brings it back tomorrow,{" "}
              <b className="text-fg-2">Good</b> spaces it out, <b className="text-fg-2">Easy</b> pushes it much further. The better you know it, the less often you see it.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

// ─── Session ───────────────────────────────────────────────────────────────

function Session({ data, focusId, onFocusUsed }: { data: ReviewsDTO; focusId: number | null; onFocusUsed: () => void }) {
  const { rate } = useReviewMutations();
  const touch = useTouch();
  const [queue, setQueue] = useState<number[] | null>(null);
  const [reviewed, setReviewed] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Build the queue once per visit (a stable order, even while the list refetches);
  // "Review now" on a card puts that card at the front.
  useEffect(() => {
    if (queue !== null && !focusId) return;
    const exists = focusId != null && data.cards.some((c) => c.issueId === focusId);
    if (queue === null) {
      const due = data.cards.filter((c) => !c.suspended && c.dueDay <= data.today).map((c) => c.issueId);
      setQueue(exists ? [focusId!, ...due.filter((x) => x !== focusId)] : due);
    } else if (exists) {
      setQueue((q) => [focusId!, ...(q ?? []).filter((x) => x !== focusId)]);
    }
    setRevealed(false);
    if (focusId) onFocusUsed();
  }, [data, focusId, queue, onFocusUsed]);

  const cardId = queue?.[0];
  const card = data.cards.find((c) => c.issueId === cardId);

  const answer = (r: Rating, el?: HTMLElement | null) => {
    if (!card) return;
    const b = el?.getBoundingClientRect();
    if (r === 1) sfx().uncheck();
    else sfx().check();
    rate.mutate({
      issueId: card.issueId,
      rating: r,
      origin: b ? { x: (b.left + b.width / 2) / window.innerWidth, y: b.top / window.innerHeight } : undefined,
    });
    setReviewed((n) => n + 1);
    // Forgotten cards come back once more at the end of this session.
    setQueue((q) => (q ? [...q.slice(1), ...(r === 1 && !q.slice(1).includes(card.issueId) ? [card.issueId] : [])] : q));
    setRevealed(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || !card) return;
      if (document.querySelector("[data-menu-panel],[role=dialog]")) return;
      if (e.key === " " || e.key === "Enter") {
        if (!revealed) {
          e.preventDefault();
          e.stopPropagation();
          sfx().click();
          setRevealed(true);
        }
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        answer(Number(e.key) as Rating, document.querySelector<HTMLElement>(`[data-rate="${e.key}"]`));
      }
    };
    // Capture phase: Space must not reach the global "start timer" hotkey here.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  if (queue === null) return null;
  if (!card) return <AllDone data={data} reviewed={reviewed} />;

  const left = queue.length;
  const preview = previewAll(card);
  return (
    <div>
      <div className="mb-3 flex items-center gap-3 text-2xs text-faint">
        <span className="font-mono">
          {reviewed} reviewed · {left} to go
        </span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
          <motion.div className="h-full rounded-full bg-accent-2" initial={false} animate={{ width: `${(reviewed / (reviewed + left)) * 100}%` }} />
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={`${card.issueId}:${reviewed}`}
          initial={{ opacity: 0, y: 10, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="rounded-2xl border border-line bg-surface"
        >
          <CardFace card={card} revealed={revealed} />
          <div className="border-t border-line-soft p-3">
            {!revealed ? (
              <button
                onClick={() => {
                  sfx().click();
                  setRevealed(true);
                }}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-3 text-sm text-fg hover:bg-[#282a35]"
              >
                <Eye className="size-4" /> Show my notes
                {!touch && <span className="ml-1 font-mono text-2xs text-faint">Space</span>}
              </button>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {RATINGS.map(({ rating, label, key, tone }) => (
                  <button
                    key={rating}
                    data-rate={key}
                    onClick={(e) => answer(rating, e.currentTarget)}
                    className={cn(
                      "flex h-14 flex-col items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                      tone === "hp" && "border-hp/30 bg-hp/10 text-hp hover:bg-hp/20",
                      tone === "flame" && "border-flame/30 bg-flame/10 text-flame hover:bg-flame/20",
                      tone === "ok" && "border-ok/30 bg-ok/10 text-ok hover:bg-ok/20",
                      tone === "accent" && "border-accent/40 bg-accent/10 text-accent-2 hover:bg-accent/20",
                    )}
                  >
                    {label}
                    <span className="font-mono text-2xs font-normal text-fg-2/80">
                      {formatInterval(preview[rating].intervalDays)}
                      {!touch && <span className="text-faint"> · {key}</span>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function CardFace({ card, revealed }: { card: ReviewCardDTO; revealed: boolean }) {
  const { data: issue } = useIssue(card.issueId);
  const { data: projects = [] } = useProjects();
  const { data: modules = [] } = useModules(card.projectId);
  const project = projects.find((p) => p.id === card.projectId);
  const mod = modules.find((m) => m.id === card.moduleId);
  return (
    <div className="p-6 max-sm:p-4">
      <div className="flex flex-wrap items-center gap-1.5 text-2xs text-faint">
        {project && (
          <span className="flex items-center gap-1">
            <span style={{ color: project.color }}>{project.icon}</span>
            {project.name}
          </span>
        )}
        {mod && (
          <>
            <ChevronRight className="size-3" />
            <span className="flex items-center gap-1">
              <Boxes className="size-3" />
              {mod.name}
            </span>
          </>
        )}
        <span className="ml-auto font-mono">
          {card.reps === 0 ? "first review" : `reviewed ${card.reps}× · last ${card.lastReviewedAt ? timeAgo(card.lastReviewedAt) : "—"}`}
        </span>
      </div>
      <div className="mt-3 flex items-start gap-2">
        <StatusIcon status={card.status} size={16} />
        <div className="min-w-0">
          <div className="font-mono text-2xs text-faint">{card.identifier}</div>
          <h2 className="text-xl font-semibold leading-snug tracking-tight text-fg">{card.title}</h2>
        </div>
      </div>
      {!revealed ? (
        <p className="mt-6 text-[13px] text-muted">Close your eyes for a moment: what do you remember about this? The key ideas, the steps, where you got stuck.</p>
      ) : (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 max-h-[50dvh] space-y-5 overflow-y-auto pr-1">
          {issue?.description ? (
            <Markdown className="text-[13.5px]">{issue.description}</Markdown>
          ) : (
            <div className="text-xs text-faint">No description on this issue.</div>
          )}
          <div>
            <div className="mb-1 text-2xs font-medium uppercase tracking-wide text-faint">Your progress notes</div>
            <ActivityFeed kind="notes" issueId={card.issueId} limit={6} compact empty="No progress notes yet — add some on the issue to make reviews richer." />
          </div>
          <Link href={`/issue/${card.identifier}`} className="inline-flex items-center gap-1 text-xs text-accent-2 hover:underline">
            Open {card.identifier} <ExternalLink className="size-3" />
          </Link>
        </motion.div>
      )}
    </div>
  );
}

function AllDone({ data, reviewed }: { data: ReviewsDTO; reviewed: number }) {
  const next = data.cards.filter((c) => !c.suspended && c.dueDay > data.today).sort((a, b) => a.dueDay.localeCompare(b.dueDay))[0];
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface px-6 py-14 text-center"
    >
      <motion.div initial={{ rotate: -20, scale: 0.5 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 12 }}>
        <Brain className="size-10 text-accent-2" />
      </motion.div>
      <div className="text-lg font-semibold text-fg">{data.cards.length === 0 ? "Nothing on the schedule yet" : "All caught up"}</div>
      <div className="max-w-sm text-xs text-muted">
        {data.cards.length === 0 ? (
          <>Open an issue you've studied and choose “Add to spaced repetition”, or use “Add issue” above. You can also turn on auto-scheduling in Settings.</>
        ) : (
          <>
            {reviewed > 0 ? `${reviewed} reviewed this session. ` : data.stats.reviewedToday > 0 ? `${data.stats.reviewedToday} reviewed today. ` : ""}
            {next ? (
              <>
                Next up {relDay(next.dueDay, data.today)}: <span className="text-fg-2">{next.title}</span>
              </>
            ) : null}
          </>
        )}
      </div>
    </motion.div>
  );
}

// ─── All cards ─────────────────────────────────────────────────────────────

function CardList({ data, onReview }: { data: ReviewsDTO; onReview: (issueId: number) => void }) {
  const { update, remove } = useReviewMutations();
  const cards = useMemo(() => [...data.cards].sort((a, b) => Number(a.suspended) - Number(b.suspended) || a.dueDay.localeCompare(b.dueDay)), [data.cards]);
  if (!cards.length) return <AllDone data={data} reviewed={0} />;
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="grid grid-cols-[minmax(0,1fr)_96px_64px_52px_88px] items-center gap-2 border-b border-line-soft px-4 py-2 text-2xs text-faint max-sm:grid-cols-[minmax(0,1fr)_80px_76px]">
        <span>Issue</span>
        <span>Next review</span>
        <span className="max-sm:hidden">Interval</span>
        <span className="max-sm:hidden">Lapses</span>
        <span />
      </div>
      {cards.map((c) => {
        const due = !c.suspended && c.dueDay <= data.today;
        return (
          <div
            key={c.issueId}
            className="group grid grid-cols-[minmax(0,1fr)_96px_64px_52px_88px] items-center gap-2 border-b border-line-soft px-4 py-2 text-[13px] last:border-b-0 hover:bg-surface-2/50 max-sm:grid-cols-[minmax(0,1fr)_80px_76px]"
          >
            <Link href={`/issue/${c.identifier}`} className={cn("flex min-w-0 items-center gap-2", c.suspended ? "text-muted" : "text-fg")}>
              <StatusIcon status={c.status} />
              <span className="shrink-0 font-mono text-2xs text-faint max-sm:hidden">{c.identifier}</span>
              <span className="truncate">{c.title}</span>
            </Link>
            <span className={cn("text-xs", c.suspended ? "text-faint" : due ? "text-accent-2" : "text-fg-2")} title={formatDay(c.dueDay, { weekday: true })}>
              {c.suspended ? "Paused" : due ? "Due now" : relDay(c.dueDay, data.today)}
            </span>
            <span className="font-mono text-2xs text-muted max-sm:hidden">{c.intervalDays ? formatInterval(c.intervalDays) : "new"}</span>
            <span className="font-mono text-2xs text-muted max-sm:hidden">{c.lapses}</span>
            <span className="flex justify-end gap-0.5">
              <button onClick={() => onReview(c.issueId)} className="rounded p-1 text-faint hover:bg-surface-3 hover:text-accent-2" title="Review now" aria-label="Review now">
                <Brain className="size-3.5" />
              </button>
              <button
                onClick={() => update.mutate({ issueId: c.issueId, patch: { suspended: !c.suspended } })}
                className="rounded p-1 text-faint hover:bg-surface-3 hover:text-fg"
                title={c.suspended ? "Resume" : "Pause"}
                aria-label={c.suspended ? "Resume" : "Pause"}
              >
                {c.suspended ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
              </button>
              <button
                onClick={() => remove.mutate(c.issueId)}
                className="rounded p-1 text-faint hover:bg-hp/10 hover:text-hp"
                title="Remove from reviews"
                aria-label="Remove from reviews"
              >
                <X className="size-3.5" />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Side panel ────────────────────────────────────────────────────────────

function StatTiles({ data }: { data: ReviewsDTO }) {
  const s = data.stats;
  const tiles = [
    { label: "Due now", value: s.due, tone: s.due ? "text-accent-2" : "text-fg" },
    { label: "Reviewed today", value: s.reviewedToday, tone: "text-fg" },
    { label: "Retention · 30d", value: s.retention == null ? "—" : `${s.retention}%`, tone: "text-fg" },
    { label: "Cards", value: s.total, tone: "text-fg" },
  ];
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface">
      {tiles.map((t, i) => (
        <div key={t.label} className={cn("px-4 py-3", i % 2 === 0 && "border-r border-line-soft", i < 2 && "border-b border-line-soft")}>
          <div className="text-2xs text-muted">{t.label}</div>
          <div className={cn("mt-0.5 font-mono text-lg font-semibold", t.tone)}>{t.value}</div>
        </div>
      ))}
    </div>
  );
}

/** Cards due per day for the next two weeks (today includes anything overdue). */
function Forecast({ data }: { data: ReviewsDTO }) {
  const f = data.stats.forecast;
  const max = Math.max(1, ...f.map((d) => d.n));
  const [hover, setHover] = useState<number | null>(null);
  const h = hover != null ? f[hover] : null;
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-fg">Coming up</span>
        <span className="text-2xs text-faint">{h ? `${formatDay(h.day, { weekday: true })} · ${h.n} card${h.n === 1 ? "" : "s"}` : "next 14 days"}</span>
      </div>
      <div className="flex h-20 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {f.map((d, i) => (
          <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} title={`${formatDay(d.day)} · ${d.n}`}>
            {d.n > 0 && <span className="mb-0.5 text-center font-mono text-[9px] text-faint">{d.n}</span>}
            <div
              className={cn("w-full rounded-t-[4px] transition-colors", i === 0 ? "bg-accent-2" : "bg-accent/55", hover === i && "bg-accent-2", d.n === 0 && "bg-surface-3")}
              style={{ height: d.n === 0 ? 2 : `${Math.max(8, (d.n / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[9px] text-faint">
        <span>Today</span>
        <span>{formatDay(f[f.length - 1].day)}</span>
      </div>
    </div>
  );
}
