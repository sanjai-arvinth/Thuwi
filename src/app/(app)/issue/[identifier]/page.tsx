"use client";

import { motion } from "motion/react";
import { Boxes, Brain, Check, ChevronRight, CornerDownRight, Gift, Link2, ListTodo, ListTree, Pause, Play, Plus, Trash, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ActivityTabs } from "@/components/activity/ActivityFeed";
import { useStatusChange } from "@/components/issues/IssueList";
import { DueChip, DuePicker, IssuePicker, LabelPicker, ModulePicker, PriorityPicker, ProjectPicker, StatusPicker } from "@/components/issues/pickers";
import { BarTimer, RowTimer } from "@/components/timer/InlineTimer";
import { EditableMarkdown } from "@/components/ui/EditableMarkdown";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  useCreateIssue,
  useDeleteIssue,
  useHabitMutations,
  useHabits,
  useIssue,
  useIssues,
  useModules,
  useProjects,
  useReviewMutations,
  useUpdateIssue,
} from "@/hooks/data";
import { dayKey } from "@/lib/day";
import { formatInterval } from "@/lib/srs";
import type { IssueDTO, ProjectDTO } from "@/lib/types";
import { cn, formatDay, relDay } from "@/lib/utils";
import { RewardInput } from "@/components/ui/RewardInput";
import { sfx } from "@/sfx/sound-engine";
import { useFx } from "@/stores/fx";
import { useUI } from "@/stores/ui";
import { formatDuration, shortDate } from "@/lib/utils";

export default function IssuePage() {
  const { identifier } = useParams<{ identifier: string }>();
  const router = useRouter();
  const { data: issue, isLoading, error } = useIssue(decodeURIComponent(identifier));
  const { data: projects = [] } = useProjects();
  const { data: siblings = [] } = useIssues(issue?.projectId);
  const { data: modules = [] } = useModules(issue?.projectId);
  const update = useUpdateIssue();
  const del = useDeleteIssue();
  const changeStatus = useStatusChange();
  const titleRef = useRef<HTMLTextAreaElement>(null);

  // Make this the keyboard target (Space = timer, S = status, P = priority).
  useEffect(() => {
    if (issue) useUI.getState().select(issue.id);
  }, [issue]);

  useEffect(() => {
    const el = titleRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [issue?.title]);

  if (isLoading) return <div className="p-6 text-faint">Loading…</div>;
  if (error || !issue) return <div className="p-6 text-muted">Issue not found.</div>;
  const project = projects.find((p) => p.id === issue.projectId);
  const mod = modules.find((m) => m.id === issue.moduleId);
  const parent = issue.parentId ? siblings.find((i) => i.id === issue.parentId) : undefined;
  const children = siblings.filter((i) => i.parentId === issue.id);
  const patch = (p: Parameters<typeof update.mutate>[0]["patch"]) => update.mutate({ id: issue.id, patch: p });

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader right={<BarTimer target={{ issueId: issue.id }} totalSec={issue.timeSec} />}>
        {project && (
          <Link href={`/projects/${project.slug}`} className="flex items-center gap-1.5 text-muted hover:text-fg">
            <span style={{ color: project.color }}>{project.icon}</span>
            <span className="truncate max-sm:hidden">{project.name}</span>
          </Link>
        )}
        {project && mod && (
          <>
            <ChevronRight className="size-3 text-faint max-sm:hidden" />
            <Link href={`/projects/${project.slug}/modules/${mod.id}`} className="flex min-w-0 items-center gap-1.5 text-muted hover:text-fg max-sm:hidden">
              <Boxes className="size-3.5 shrink-0" />
              <span className="truncate">{mod.name}</span>
            </Link>
          </>
        )}
        {parent && (
          <>
            <ChevronRight className="size-3 text-faint" />
            <Link href={`/issue/${parent.identifier}`} className="whitespace-nowrap font-mono text-xs text-muted hover:text-fg">
              {parent.identifier}
            </Link>
          </>
        )}
        <ChevronRight className="size-3 text-faint" />
        <span className="whitespace-nowrap font-mono text-xs text-fg-2">{issue.identifier}</span>
        <button
          onClick={() => {
            void navigator.clipboard.writeText(window.location.href);
            sfx().click();
            useFx.getState().toast({ tone: "neutral", title: "Link copied" });
          }}
          className="rounded p-1 text-faint hover:bg-surface-2 hover:text-fg-2"
          title="Copy link"
        >
          <Link2 className="size-3.5" />
        </button>
      </PageHeader>

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 px-8 py-8 max-sm:px-4 lg:px-12">
          {parent && (
            <Link href={`/issue/${parent.identifier}`} className="mb-2 flex items-center gap-1.5 text-xs text-muted hover:text-fg">
              <CornerDownRight className="size-3.5" />
              Sub-issue of <span className="font-mono text-2xs">{parent.identifier}</span>
              <span className="truncate">{parent.title}</span>
            </Link>
          )}
          <textarea
            ref={titleRef}
            key={issue.id}
            defaultValue={issue.title}
            rows={1}
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${el.scrollHeight}px`;
            }}
            onBlur={(e) => {
              const v = e.target.value.replace(/\n/g, " ").trim();
              if (v && v !== issue.title) patch({ title: v });
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            className="w-full resize-none overflow-hidden bg-transparent text-2xl font-semibold leading-tight tracking-tight text-fg outline-none"
          />
          <div className="mt-4">
            <EditableMarkdown value={issue.description} onSave={(description) => patch({ description })} />
          </div>

          {!issue.parentId && <SubIssues issue={issue} subs={children} />}

          <div className="mt-12 border-t border-line-soft pt-6">
            <div className="mb-3 flex items-center text-[13px] font-medium text-fg">
              Activity
              <span className="ml-auto text-2xs font-normal text-faint">
                {formatDuration(issue.timeSec)} logged · created {shortDate(issue.createdAt)}
              </span>
            </div>
            <ActivityTabs issueId={issue.id} />
          </div>
        </div>

        <aside className="border-line-soft px-5 py-6 lg:border-l">
          <div className="space-y-0.5 text-xs">
            <Prop label="Status">
              <StatusPicker variant="row" value={issue.status} onChange={(s) => changeStatus(issue, s, document.body)} />
            </Prop>
            <Prop label="Priority">
              <PriorityPicker
                variant="row"
                value={issue.priority}
                onChange={(p) => {
                  sfx().click();
                  patch({ priority: p });
                }}
              />
            </Prop>
            <Prop label="Labels">
              <LabelPicker variant="row" value={issue.labelIds} onChange={(labelIds) => patch({ labelIds })} />
            </Prop>
            <Prop label="Project">
              <ProjectPicker variant="row" value={issue.projectId} projects={projects} onChange={(projectId) => patch({ projectId })} />
            </Prop>
            <Prop label="Module">
              <ModulePicker
                variant="row"
                projectId={issue.projectId}
                value={issue.moduleId}
                onChange={(moduleId) => patch({ moduleId })}
                disabled={issue.parentId ? "Sub-issues follow their parent's module" : undefined}
              />
            </Prop>
            <Prop label="Due">
              <DuePicker variant="row" value={issue.dueDay} label="No due date" onChange={(dueDay) => patch({ dueDay })} />
            </Prop>
            <Prop label="Parent">
              <ParentPicker issue={issue} siblings={siblings} projects={projects} parent={parent} onChange={(parentId) => patch({ parentId })} />
            </Prop>
          </div>
          <ReviewBlock issue={issue} />
          <div className="mt-5 space-y-3 border-t border-line-soft pt-5 text-xs">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-faint">
                <Gift className="size-3.5" /> Reward for finishing
              </div>
              <RewardInput value={issue.customReward} onSave={(customReward) => patch({ customReward })} />
              <div className="mt-1 text-2xs leading-snug text-faint">
                {issue.customReward ? "You get this instead of gold (XP still counts)." : "Pick a real treat, or leave empty to earn gold."}
              </div>
            </div>
            <LinkedTodo issueId={issue.id} title={issue.title} />
          </div>
          <div className="mt-6 space-y-2 border-t border-line-soft pt-5 text-xs">
            <Row label="Time logged" value={formatDuration(issue.timeSec + children.reduce((a, c) => a + c.timeSec, 0))} />
            {children.length > 0 && <Row label="· on sub-issues" value={formatDuration(children.reduce((a, c) => a + c.timeSec, 0))} />}
            <Row label="Created" value={new Date(issue.createdAt).toLocaleDateString()} />
            {issue.completedAt && <Row label="Completed" value={new Date(issue.completedAt).toLocaleDateString()} />}
          </div>
          <button
            onClick={() => {
              if (
                confirm(
                  `Delete ${issue.identifier}? Its logged time stays in your totals.${children.length ? ` Its ${children.length} sub-issue(s) are kept as top-level issues.` : ""}`,
                )
              ) {
                del.mutate(issue.id);
                router.push(project ? `/projects/${project.slug}` : "/issues");
              }
            }}
            className="mt-6 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-faint hover:bg-hp/10 hover:text-hp"
          >
            <Trash className="size-3.5" /> Delete issue
          </button>
        </aside>
      </div>
    </div>
  );
}

function ParentPicker({
  issue,
  siblings,
  projects,
  parent,
  onChange,
}: {
  issue: IssueDTO;
  siblings: IssueDTO[];
  projects: ProjectDTO[];
  parent?: IssueDTO;
  onChange: (id: number | null) => void;
}) {
  if (issue.sub)
    return <span className="flex h-7 items-center px-2 text-[13px] text-faint" title="Issues with sub-issues stay top-level">Top-level · has sub-issues</span>;
  // Only top-level issues of the same project can be parents (one level deep).
  const candidates = siblings.filter((i) => !i.parentId && i.id !== issue.id);
  return (
    <div className="flex items-center gap-1">
      <IssuePicker
        issues={candidates}
        projects={projects}
        value={parent ? [parent.id] : []}
        onChange={(ids) => onChange(ids[0] ?? null)}
        placeholder="Parent issue…"
        trigger={(p) => (
          <button {...p} type="button" className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2">
            <CornerDownRight className="size-3.5 shrink-0 text-muted" />
            {parent ? (
              <span className="truncate">
                <span className="font-mono text-2xs text-faint">{parent.identifier}</span> {parent.title}
              </span>
            ) : (
              <span className="text-muted">None</span>
            )}
          </button>
        )}
      />
      {parent && (
        <button onClick={() => onChange(null)} className="rounded p-1 text-faint hover:bg-surface-2 hover:text-fg" aria-label="Remove parent" title="Make top-level">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Sub-issues: a checklist of real issues, each with its own status, timer and notes. */
function SubIssues({ issue, subs }: { issue: IssueDTO; subs: IssueDTO[] }) {
  const create = useCreateIssue();
  const changeStatus = useStatusChange();
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const ordered = [...subs].sort((a, b) => Number(a.status === "done" || a.status === "canceled") - Number(b.status === "done" || b.status === "canceled") || a.id - b.id);
  const counted = subs.filter((s) => s.status !== "canceled");
  const done = counted.filter((s) => s.status === "done").length;
  const pct = counted.length ? (done / counted.length) * 100 : 0;
  const submit = () => {
    const t = title.trim();
    if (!t) return;
    sfx().pop();
    create.mutate({ projectId: issue.projectId, parentId: issue.id, title: t, status: "todo" });
    setTitle("");
  };
  return (
    <div className="mt-10">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-fg">
        <ListTree className="size-4 text-muted" />
        Sub-issues
        {counted.length > 0 && (
          <>
            <span className="font-mono text-2xs font-normal text-faint">
              {done}/{counted.length}
            </span>
            <div className="h-1 w-24 overflow-hidden rounded-full bg-surface-3">
              <motion.div className={cn("h-full rounded-full", pct >= 100 ? "bg-ok" : "bg-accent-2")} initial={false} animate={{ width: `${pct}%` }} />
            </div>
          </>
        )}
        <button
          onClick={() => setAdding(true)}
          className="ml-auto flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-normal text-muted hover:bg-surface-2 hover:text-fg"
        >
          <Plus className="size-3.5" /> Add
        </button>
      </div>
      <div className="overflow-hidden rounded-lg border border-line-soft">
        {ordered.map((s) => (
          <div key={s.id} className="group/row flex h-9 items-center gap-2 border-b border-line-soft px-2 text-[13px] last:border-b-0 hover:bg-surface-2/60">
            <StatusPicker value={s.status} onChange={(st) => changeStatus(s, st, document.body)} />
            <span className="w-14 shrink-0 font-mono text-2xs text-faint max-sm:hidden">{s.identifier}</span>
            <Link href={`/issue/${s.identifier}`} className={cn("min-w-0 flex-1 truncate hover:underline", s.status === "done" || s.status === "canceled" ? "text-muted line-through decoration-faint" : "text-fg")}>
              {s.title}
            </Link>
            {s.status !== "done" && <DueChip day={s.dueDay} />}
            <RowTimer target={{ issueId: s.id }} totalSec={s.timeSec} className="w-14 justify-end max-sm:w-auto" />
          </div>
        ))}
        {(adding || subs.length === 0) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex h-9 items-center gap-2 px-2"
          >
            <Plus className="ml-1.5 size-3.5 text-faint" />
            <input
              autoFocus={adding}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  setTitle("");
                  setAdding(false);
                }
              }}
              onBlur={() => !title && setAdding(false)}
              placeholder="Add a sub-issue… (Enter)"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-faint"
            />
          </form>
        )}
      </div>
    </div>
  );
}

/** Spaced repetition for this issue: schedule it, see the next review, review early. */
function ReviewBlock({ issue }: { issue: IssueDTO }) {
  const { add, remove, update } = useReviewMutations();
  const r = issue.review;
  const today = dayKey();
  return (
    <div className="mt-5 border-t border-line-soft pt-5 text-xs">
      <div className="mb-1.5 flex items-center gap-1.5 text-faint">
        <Brain className="size-3.5" /> Revision
      </div>
      {!r ? (
        <>
          <button
            onClick={() => {
              sfx().pop();
              add.mutate({ issueId: issue.id });
            }}
            className="flex w-full items-center gap-2 rounded-md border border-dashed border-line px-2 py-1.5 text-muted hover:text-fg-2"
          >
            <Plus className="size-3.5" /> Add to spaced repetition
          </button>
          <div className="mt-1 text-2xs leading-snug text-faint">First review tomorrow. Each answer spaces the next one further out.</div>
        </>
      ) : (
        <div className="rounded-md border border-line-soft bg-surface px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className={cn("text-[13px]", r.suspended ? "text-muted" : r.dueDay <= today ? "text-accent-2" : "text-fg-2")}>
              {r.suspended ? "Paused" : r.dueDay <= today ? "Due now" : `Next ${relDay(r.dueDay, today)}`}
            </span>
            {!r.suspended && <span className="font-mono text-2xs text-faint">{r.intervalDays ? `every ${formatInterval(r.intervalDays)}` : "new"}</span>}
          </div>
          {!r.suspended && r.dueDay > today && <div className="text-2xs text-faint">{formatDay(r.dueDay, { weekday: true })}</div>}
          <div className="mt-2 flex flex-wrap gap-1">
            <Link
              href={`/reviews?issue=${issue.id}`}
              className="flex h-6 items-center gap-1 rounded bg-accent/15 px-2 text-2xs text-accent-2 hover:bg-accent/25"
            >
              <Brain className="size-3" /> Review now
            </Link>
            <button
              onClick={() => update.mutate({ issueId: issue.id, patch: { suspended: !r.suspended } })}
              className="flex h-6 items-center gap-1 rounded px-2 text-2xs text-muted hover:bg-surface-2 hover:text-fg"
            >
              {r.suspended ? <Play className="size-3" /> : <Pause className="size-3" />} {r.suspended ? "Resume" : "Pause"}
            </button>
            <button
              onClick={() => remove.mutate(issue.id)}
              className="flex h-6 items-center gap-1 rounded px-2 text-2xs text-muted hover:bg-hp/10 hover:text-hp"
            >
              <X className="size-3" /> Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function LinkedTodo({ issueId, title }: { issueId: number; title: string }) {
  const { data: habits = [] } = useHabits();
  const { create } = useHabitMutations();
  const todo = habits.find((h) => h.type === "todo" && h.issueId === issueId);
  if (todo)
    return (
      <Link href="/habits" className="flex items-center gap-2 rounded-md border border-line-soft px-2 py-1.5 text-fg-2 hover:bg-surface-2">
        <span className={todo.completed ? "flex size-3.5 items-center justify-center rounded bg-ok text-bg" : "size-3.5 rounded border border-[#3a3d47]"}>
          {todo.completed && <Check className="size-2.5" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1 truncate">To-do: {todo.title}</span>
      </Link>
    );
  return (
    <button
      onClick={() => {
        sfx().pop();
        create.mutate({ type: "todo", title, issueId });
      }}
      className="flex w-full items-center gap-2 rounded-md border border-dashed border-line px-2 py-1.5 text-muted hover:border-line hover:text-fg-2"
    >
      <ListTodo className="size-3.5" /> Add to my to-dos (stays in sync)
    </button>
  );
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[72px_1fr] items-center gap-1">
      <span className="text-faint">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-faint">{label}</span>
      <span className="font-mono text-fg-2">{value}</span>
    </div>
  );
}
