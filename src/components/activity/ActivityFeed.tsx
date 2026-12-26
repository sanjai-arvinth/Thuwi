"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Boxes,
  Brain,
  CalendarDays,
  CircleCheck,
  CornerDownRight,
  ListTree,
  Clock,
  Flame,
  FolderInput,
  Gift,
  HeartCrack,
  MessageSquare,
  Pencil,
  Plus,
  Repeat,
  Tag,
  Trash,
  Trophy,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTouch } from "@/hooks/media";
import { useActivity, useAddComment, useDeleteComment, useSettings } from "@/hooks/data";
import { STATUSES, STATUS_META, type Status } from "@/lib/constants";
import type { ActivityDTO } from "@/lib/types";
import { formatInterval } from "@/lib/srs";
import { cn, formatDay, formatDuration, timeAgo } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { PriorityIcon, StatusIcon } from "../issues/icons";
import { Markdown } from "../ui/Markdown";

function statusKey(label: unknown): Status | undefined {
  return STATUSES.find((s) => STATUS_META[s].label === label);
}

const PRIORITY_BY_LABEL: Record<string, 0 | 1 | 2 | 3 | 4> = { "No priority": 0, Urgent: 1, High: 2, Medium: 3, Low: 4 };

function XpTag({ xp, crit }: { xp?: unknown; crit?: unknown }) {
  if (!xp) return null;
  return (
    <span className={cn("ml-1.5 font-mono text-2xs", Number(crit) > 1 ? "text-gold" : "text-xp/80")}>
      +{String(xp)} XP{Number(crit) > 1 ? ` · ${crit}× crit` : ""}
    </span>
  );
}

function describe(a: ActivityDTO, showIssue: boolean): { icon: React.ReactNode; text: React.ReactNode } {
  const p = a.payload as Record<string, unknown>;
  const ref =
    showIssue && a.issue ? (
      <Link href={`/issue/${a.issue.identifier}`} className="text-fg-2 hover:text-fg" onClick={(e) => e.stopPropagation()}>
        <span className="font-mono text-2xs text-muted">{a.issue.identifier}</span> {a.issue.title}
      </Link>
    ) : null;
  const on = ref ? <> on {ref}</> : null;

  switch (a.type) {
    case "issue_created":
      return { icon: <Plus className="size-3.5" />, text: <>Created {ref ?? "the issue"}</> };
    case "status": {
      const to = statusKey(p.to);
      return {
        icon: to ? <StatusIcon status={to} size={13} /> : <ArrowRight className="size-3.5" />,
        text: (
          <>
            {ref ? <>{ref} · </> : null}Moved from <b className="font-medium text-fg-2">{String(p.from)}</b> to{" "}
            <b className="font-medium text-fg-2">{String(p.to)}</b>
            <XpTag xp={p.xp} crit={p.crit} />
          </>
        ),
      };
    }
    case "priority":
      return {
        icon: <PriorityIcon priority={PRIORITY_BY_LABEL[String(p.to)] ?? 0} size={13} />,
        text: (
          <>
            Changed priority from <b className="font-medium text-fg-2">{String(p.from)}</b> to{" "}
            <b className="font-medium text-fg-2">{String(p.to)}</b>
            {on}
          </>
        ),
      };
    case "labels": {
      const added = (p.added as string[]) ?? [];
      const removed = (p.removed as string[]) ?? [];
      return {
        icon: <Tag className="size-3.5" />,
        text: (
          <>
            {added.length > 0 && <>Added {added.map((l) => <b key={l} className="font-medium text-fg-2">{l} </b>)}</>}
            {added.length > 0 && removed.length > 0 && "· "}
            {removed.length > 0 && <>Removed {removed.map((l) => <b key={l} className="font-medium text-fg-2">{l} </b>)}</>}
            {on}
          </>
        ),
      };
    }
    case "title":
      return { icon: <Pencil className="size-3.5" />, text: <>Renamed to <b className="font-medium text-fg-2">{String(p.to)}</b></> };
    case "project":
      return { icon: <FolderInput className="size-3.5" />, text: <>Moved from {String(p.from)} to <b className="font-medium text-fg-2">{String(p.to)}</b>{on}</> };
    case "time":
      return {
        icon: <Clock className="size-3.5 text-accent-2" />,
        text: (
          <>
            {p.manual ? "Logged" : "Focused for"} <b className="font-medium text-fg-2">{formatDuration(Number(p.durationSec))}</b>
            {p.mode === "pomodoro" ? " · pomodoro 🍅" : ""}
            {Number(p.split) > 1 && (
              <span className="text-faint">
                {" "}
                · share of a {formatDuration(Number(p.sessionSec))} session across {String(p.split)} issues
              </span>
            )}
            {on}
            <XpTag xp={p.xp} />
            {a.body && <span className="text-fg-2"> — “{a.body}”</span>}
          </>
        ),
      };
    case "module_created":
      return { icon: <Boxes className="size-3.5" />, text: <>Created module <b className="font-medium text-fg-2">{String(p.name)}</b></> };
    case "module":
      return {
        icon: <Boxes className="size-3.5" />,
        text: p.to ? (
          <>
            Moved to module <b className="font-medium text-fg-2">{String(p.to)}</b>
            {on}
          </>
        ) : (
          <>Removed from module {p.from ? <b className="font-medium text-fg-2">{String(p.from)}</b> : null}{on}</>
        ),
      };
    case "sub_issue":
      return {
        icon: <ListTree className="size-3.5" />,
        text: (
          <>
            Added sub-issue <span className="font-mono text-2xs text-muted">{String(p.identifier)}</span> <b className="font-medium text-fg-2">{String(p.title)}</b>
            {on}
          </>
        ),
      };
    case "parent":
      return {
        icon: <CornerDownRight className="size-3.5" />,
        text: p.to ? (
          <>
            Made a sub-issue of <span className="font-mono text-2xs text-muted">{String(p.to)}</span> {p.title ? <b className="font-medium text-fg-2">{String(p.title)}</b> : null}
            {on}
          </>
        ) : (
          <>Made a top-level issue{on}</>
        ),
      };
    case "due":
      return {
        icon: <CalendarDays className="size-3.5" />,
        text: p.to ? (
          <>
            Set the due date to <b className="font-medium text-fg-2">{formatDay(String(p.to))}</b>
            {on}
          </>
        ) : (
          <>Removed the due date{on}</>
        ),
      };
    case "review":
      return {
        icon: <Brain className="size-3.5 text-accent-2" />,
        text: (
          <>
            Reviewed{ref ? <> {ref}</> : null} · <b className={cn("font-medium", Number(p.rating) === 1 ? "text-hp" : "text-fg-2")}>{String(p.label)}</b>
            <span className="text-faint"> · next in {formatInterval(Number(p.intervalDays))}</span>
            <XpTag xp={p.xp} />
          </>
        ),
      };
    case "review_added":
      return {
        icon: <Brain className="size-3.5" />,
        text: (
          <>
            Added to spaced repetition{on}
            {p.dueDay ? <span className="text-faint"> · first review {formatDay(String(p.dueDay))}</span> : null}
          </>
        ),
      };
    case "review_removed":
      return { icon: <Brain className="size-3.5" />, text: <>Removed from spaced repetition{on}</> };
    case "project_created":
      return { icon: <Plus className="size-3.5" />, text: <>Created project <b className="font-medium text-fg-2">{String(p.name)}</b></> };
    case "daily":
      return {
        icon: <CircleCheck className="size-3.5 text-ok" />,
        text: (
          <>
            Completed daily <b className="font-medium text-fg-2">{String(p.title)}</b>
            {Number(p.streak) > 1 && <span className="text-flame"> · {String(p.streak)}🔥</span>}
            <XpTag xp={p.xp} crit={p.crit} />
          </>
        ),
      };
    case "todo":
      return {
        icon: <CircleCheck className="size-3.5 text-ok" />,
        text: (
          <>
            Checked off to-do <b className="font-medium text-fg-2">{String(p.title)}</b>
            {p.linked ? <span className="text-faint"> · completed the linked issue</span> : null}
            <XpTag xp={p.xp} crit={p.crit} />
          </>
        ),
      };
    case "habit":
      return Number(p.delta) > 0
        ? { icon: <Repeat className="size-3.5 text-ok" />, text: <>+ <b className="font-medium text-fg-2">{String(p.title)}</b><XpTag xp={p.xp} crit={p.crit} /></> }
        : { icon: <HeartCrack className="size-3.5 text-hp" />, text: <>− <b className="font-medium text-fg-2">{String(p.title)}</b> <span className="text-hp">−{String(p.hp)} HP</span></> };
    case "reward":
      return { icon: <Gift className="size-3.5 text-gold" />, text: <>Redeemed <b className="font-medium text-fg-2">{String(p.icon ?? "")} {String(p.title)}</b> <span className="font-mono text-2xs text-gold">−{String(p.cost)}g</span></> };
    case "level_up":
      return { icon: <Trophy className="size-3.5 text-xp" />, text: <>Reached <b className="font-medium text-xp">level {String(p.level)}</b></> };
    case "streak":
      return { icon: <Flame className="size-3.5 text-flame" />, text: <>Daily goal met · <b className="font-medium text-flame">{String(p.streak)}-day streak</b></> };
    case "fainted":
      return { icon: <HeartCrack className="size-3.5 text-hp" />, text: <>Fainted — lost {String(p.goldLost)} gold</> };
    case "custom_reward":
      return {
        icon: <Gift className="size-3.5 text-gold" />,
        text: p.to ? (
          <>
            Set the reward to <b className="font-medium text-fg-2">{String(p.to)}</b>
            {on}
          </>
        ) : (
          <>Removed the custom reward{on}</>
        ),
      };
    case "treat":
      return {
        icon: <Gift className="size-3.5 text-gold" />,
        text: (
          <>
            Unlocked <b className="font-medium text-gold">{String(p.title)}</b>
            <span className="text-faint"> · {String(p.source)}</span>
          </>
        ),
      };
    default:
      return { icon: <Zap className="size-3.5" />, text: a.type };
  }
}

/** One activity stream, always newest first. */
export function ActivityFeed({
  issueId,
  projectId,
  limit,
  showIssue,
  kind,
  composer = false,
  compact,
  empty = "No activity yet.",
}: {
  issueId?: number;
  projectId?: number;
  limit?: number;
  showIssue?: boolean;
  kind?: "notes" | "changes";
  composer?: boolean;
  compact?: boolean;
  empty?: string;
}) {
  const { data: items = [], isLoading } = useActivity({ issueId, projectId, limit, kind });

  return (
    <div>
      {composer && <Composer issueId={issueId} projectId={projectId} />}
      {isLoading && <div className="py-4 text-xs text-faint">Loading…</div>}
      <ol className={cn("relative", composer && "mt-4")}>
        {items.length > 1 && <span className="absolute bottom-2 left-[9px] top-2 w-px bg-line-soft" />}
        <AnimatePresence initial={false}>
          {items.map((a) => (
            <motion.li
              key={a.id}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 34 }}
            >
              {a.type === "comment" ? <Comment a={a} showIssue={showIssue} /> : <Event a={a} showIssue={!!showIssue} compact={compact} />}
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {!isLoading && items.length === 0 && <div className="py-3 text-xs text-faint">{empty}</div>}
    </div>
  );
}

/** Two tabs: your progress log (notes you write) and the automatic change history. */
export function ActivityTabs({ issueId, projectId, showIssue }: { issueId?: number; projectId?: number; showIssue?: boolean }) {
  const [tab, setTab] = useState<"notes" | "changes">("notes");
  const { data: settings } = useSettings();
  return (
    <div>
      <div className="mb-4 flex items-center gap-1">
        {(
          [
            ["notes", "Progress log"],
            ["changes", "Changes"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => {
              sfx().click();
              setTab(k);
            }}
            className={cn(
              "relative h-7 rounded-md px-2.5 text-xs transition-colors",
              tab === k ? "text-fg" : "text-muted hover:text-fg-2",
            )}
          >
            {tab === k && (
              <motion.span layoutId={`acttab-${issueId ?? projectId}`} className="absolute inset-0 rounded-md bg-surface-3" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
            )}
            <span className="relative">{label}</span>
          </button>
        ))}
        {tab === "changes" && settings && (
          <span className="ml-auto text-2xs text-faint">Keeps the latest {settings.changeLogLimit} · change in Settings</span>
        )}
      </div>
      {tab === "notes" ? (
        <ActivityFeed
          key="notes"
          kind="notes"
          issueId={issueId}
          projectId={projectId}
          showIssue={showIssue}
          composer
          limit={200}
          empty="No progress logged yet — write what you learned, where you got stuck, what's next."
        />
      ) : (
        <ActivityFeed key="changes" kind="changes" issueId={issueId} projectId={projectId} showIssue={showIssue} limit={500} empty="No changes yet." />
      )}
    </div>
  );
}

function Event({ a, showIssue, compact }: { a: ActivityDTO; showIssue: boolean; compact?: boolean }) {
  const { icon, text } = describe(a, showIssue);
  return (
    <div className={cn("relative flex items-start gap-3 text-xs text-muted", compact ? "py-1" : "py-1.5")}>
      <span className="relative z-[1] mt-px flex size-[19px] shrink-0 items-center justify-center rounded-full bg-bg text-faint ring-4 ring-bg">
        {icon}
      </span>
      <span className="min-w-0 flex-1 leading-[19px]">
        {text}
        <span className="text-faint" title={new Date(a.createdAt).toLocaleString()}>
          {" "}
          · {timeAgo(a.createdAt)}
        </span>
      </span>
    </div>
  );
}

function Comment({ a, showIssue }: { a: ActivityDTO; showIssue?: boolean }) {
  const del = useDeleteComment();
  return (
    <div className="group relative flex items-start gap-3 py-2">
      <span className="relative z-[1] mt-1.5 flex size-[19px] shrink-0 items-center justify-center rounded-full bg-bg text-faint ring-4 ring-bg">
        <MessageSquare className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3.5 py-2.5">
        <div className="mb-1 flex items-center gap-2 text-2xs text-faint">
          <span className="font-medium text-fg-2">Progress</span>
          {showIssue && a.issue && (
            <Link href={`/issue/${a.issue.identifier}`} className="font-mono hover:text-fg-2">
              {a.issue.identifier}
            </Link>
          )}
          <span title={new Date(a.createdAt).toLocaleString()}>{timeAgo(a.createdAt)}</span>
          <button
            onClick={() => del.mutate(a.id)}
            className="ml-auto opacity-0 transition-opacity hover:text-hp group-hover:opacity-100"
            title="Delete note"
          >
            <Trash className="size-3" />
          </button>
        </div>
        <Markdown className="text-[13px]">{a.body}</Markdown>
      </div>
    </div>
  );
}

function Composer({ issueId, projectId }: { issueId?: number; projectId?: number }) {
  const [body, setBody] = useState("");
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const touch = useTouch();
  const blurTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(blurTimer.current), []);
  const add = useAddComment();
  const submit = () => {
    if (!body.trim()) return;
    sfx().pop();
    add.mutate({ issueId, projectId, body });
    setBody("");
    // Collapse now, not on the next tap: otherwise the page jumps under the finger and that tap misses.
    clearTimeout(blurTimer.current);
    setFocused(false);
    ref.current?.blur();
  };
  return (
    <div className={cn("rounded-lg border bg-surface transition-colors", focused ? "border-[#33364a]" : "border-line")}>
      <textarea
        ref={ref}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onFocus={() => {
          clearTimeout(blurTimer.current);
          setFocused(true);
        }}
        // Shrink a moment after focus leaves, so the tap that moved focus lands where it was aimed.
        onBlur={() => {
          clearTimeout(blurTimer.current);
          blurTimer.current = setTimeout(() => setFocused(false), 250);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            submit();
          }
        }}
        rows={focused || body ? 3 : 1}
        placeholder={touch ? "Log your progress… (markdown)" : "Log your progress… (markdown, Ctrl+Enter to post)"}
        className="block w-full resize-none bg-transparent px-3.5 py-2.5 text-[13px] text-fg outline-none placeholder:text-faint"
      />
      {(focused || body) && (
        <div className="flex justify-end px-2 pb-2">
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
            disabled={!body.trim()}
            className="h-6 rounded-md bg-surface-3 px-2.5 text-xs text-fg-2 hover:text-fg disabled:opacity-40"
          >
            Log progress
          </button>
        </div>
      )}
    </div>
  );
}

