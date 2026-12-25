"use client";

import { Check, ChevronRight, Gift, Link2, ListTodo, Trash } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ActivityTabs } from "@/components/activity/ActivityFeed";
import { useStatusChange } from "@/components/issues/IssueList";
import { LabelPicker, PriorityPicker, ProjectPicker, StatusPicker } from "@/components/issues/pickers";
import { BarTimer } from "@/components/timer/InlineTimer";
import { EditableMarkdown } from "@/components/ui/EditableMarkdown";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDeleteIssue, useHabitMutations, useHabits, useIssue, useProjects, useUpdateIssue } from "@/hooks/data";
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
        <div className="min-w-0 px-8 py-8 lg:px-12">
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
          </div>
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
            <Row label="Time logged" value={formatDuration(issue.timeSec)} />
            <Row label="Created" value={new Date(issue.createdAt).toLocaleDateString()} />
            {issue.completedAt && <Row label="Completed" value={new Date(issue.completedAt).toLocaleDateString()} />}
          </div>
          <button
            onClick={() => {
              if (confirm(`Delete ${issue.identifier}? Its logged time stays in your totals.`)) {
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
