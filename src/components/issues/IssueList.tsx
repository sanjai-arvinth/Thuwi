"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Boxes, Brain, ChevronRight, CornerDownRight, ListTree, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLabels, useUpdateIssue } from "@/hooks/data";
import { STATUS_META, type Status } from "@/lib/constants";
import { dayKey } from "@/lib/day";
import type { IssueDTO, ModuleDTO, ProjectDTO } from "@/lib/types";
import { cn, shortDate } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";
import { RowTimer } from "../timer/InlineTimer";
import { StatusIcon } from "./icons";
import { DueChip, LabelChip, PriorityPicker, StatusPicker } from "./pickers";

/** Small markers shared by list rows and board cards. */
export function IssueMeta({ issue, modules, className }: { issue: IssueDTO; modules?: ModuleDTO[]; className?: string }) {
  const done = issue.status === "done" || issue.status === "canceled";
  const reviewDue = issue.review && !issue.review.suspended && issue.review.dueDay <= dayKey();
  const mod = modules && issue.moduleId ? modules.find((m) => m.id === issue.moduleId) : undefined;
  return (
    <span className={cn("flex shrink-0 items-center gap-1.5", className)}>
      {reviewDue && (
        <span className="inline-flex h-5 items-center gap-1 rounded-full bg-accent/15 px-1.5 text-2xs text-accent-2" title="Due for review">
          <Brain className="size-3" />
          <span className="max-sm:hidden">Review</span>
        </span>
      )}
      {issue.sub && (
        <span
          className={cn("inline-flex items-center gap-1 font-mono text-2xs", issue.sub.done === issue.sub.total ? "text-ok" : "text-faint")}
          title={`${issue.sub.done} of ${issue.sub.total} sub-issues done`}
        >
          <ListTree className="size-3" />
          {issue.sub.done}/{issue.sub.total}
        </span>
      )}
      {!done && <DueChip day={issue.dueDay} />}
      {mod && (
        <span className="hidden h-5 max-w-36 items-center gap-1 rounded-full border border-line px-2 text-2xs text-muted lg:inline-flex" title={`Module: ${mod.name}`}>
          <Boxes className="size-3 shrink-0" />
          <span className="truncate">{mod.name}</span>
        </span>
      )}
    </span>
  );
}

export const LIST_ORDER: Status[] = ["in_progress", "todo", "backlog", "done", "canceled"];

export function useStatusChange() {
  const update = useUpdateIssue();
  return (issue: IssueDTO, status: Status, el?: HTMLElement | null) => {
    if (status === issue.status) return;
    const r = el?.getBoundingClientRect();
    const origin = r ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight } : undefined;
    if (status === "done") sfx().swoosh();
    else sfx().click();
    update.mutate({ id: issue.id, patch: { status }, origin });
  };
}

export function IssueList({
  issues,
  projects,
  modules,
  showProject,
  defaultProjectId,
  defaultModuleId,
}: {
  issues: IssueDTO[];
  projects: ProjectDTO[];
  modules?: ModuleDTO[];
  showProject?: boolean;
  defaultProjectId?: number;
  defaultModuleId?: number;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ canceled: true });
  const openCreate = useUI((s) => s.openCreate);

  return (
    <LayoutGroup>
      <div className="pb-24">
        {LIST_ORDER.map((status) => {
          const rows = issues.filter((i) => i.status === status);
          if (rows.length === 0 && (status === "canceled" || status === "backlog")) return null;
          const isCollapsed = collapsed[status];
          return (
            <section key={status}>
              <div className="group sticky top-0 z-10 flex h-9 items-center gap-2 border-y border-line-soft bg-surface-2/90 px-5 backdrop-blur max-sm:px-3">
                <button
                  onClick={() => setCollapsed((c) => ({ ...c, [status]: !c[status] }))}
                  className="flex items-center gap-2 text-[13px] text-fg"
                >
                  <ChevronRight className={cn("size-3 text-faint transition-transform", !isCollapsed && "rotate-90")} />
                  <StatusIcon status={status} />
                  <span className="font-medium">{STATUS_META[status].label}</span>
                  <span className="text-faint">{rows.length}</span>
                </button>
                <button
                  onClick={() => openCreate({ status, projectId: defaultProjectId, moduleId: defaultModuleId })}
                  className="ml-auto rounded p-1 text-faint opacity-0 hover:bg-surface-3 hover:text-fg group-hover:opacity-100"
                  title={`New ${STATUS_META[status].label} issue`}
                >
                  <Plus className="size-3.5" />
                </button>
              </div>
              {!isCollapsed && (
                <motion.div layout>
                  <AnimatePresence initial={false}>
                    {rows.map((issue) => (
                      <IssueRow key={issue.id} issue={issue} project={projects.find((p) => p.id === issue.projectId)} showProject={showProject} modules={modules} />
                    ))}
                  </AnimatePresence>
                  {rows.length === 0 && <div className="px-12 py-2.5 text-xs text-faint">No issues</div>}
                </motion.div>
              )}
            </section>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

function IssueRow({ issue, project, showProject, modules }: { issue: IssueDTO; project?: ProjectDTO; showProject?: boolean; modules?: ModuleDTO[] }) {
  const router = useRouter();
  const selected = useUI((s) => s.selectedIssueId === issue.id);
  const select = useUI((s) => s.select);
  const update = useUpdateIssue();
  const changeStatus = useStatusChange();
  const { data: labels } = useLabels();
  const [flash, setFlash] = useState(0);
  const done = issue.status === "done" || issue.status === "canceled";

  return (
    <motion.div
      layout
      layoutId={`issue-${issue.id}`}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 40 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", stiffness: 500, damping: 40, opacity: { duration: 0.15 } }}
      data-issue-id={issue.id}
      onMouseEnter={() => select(issue.id)}
      onClick={() => router.push(`/issue/${issue.identifier}`)}
      className={cn(
        "group/row relative flex cursor-default items-center gap-2 overflow-hidden border-b border-line-soft px-5 text-[13px] max-sm:px-3",
        selected ? "bg-surface-2" : "hover:bg-surface-2/60",
      )}
    >
      {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
      <AnimatePresence>
        {flash > 0 && (
          <motion.span
            key={flash}
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-accent/25 via-accent/10 to-transparent"
            initial={{ opacity: 1, x: "-30%" }}
            animate={{ opacity: 0, x: "10%" }}
            transition={{ duration: 0.9 }}
          />
        )}
      </AnimatePresence>
      <div onClick={(e) => e.stopPropagation()} className="flex items-center">
        <PriorityPicker
          value={issue.priority}
          onChange={(p) => {
            sfx().click();
            update.mutate({ id: issue.id, patch: { priority: p } });
          }}
        />
      </div>
      <span className="w-16 shrink-0 font-mono text-2xs text-faint max-sm:hidden">{issue.identifier}</span>
      <div onClick={(e) => e.stopPropagation()} className="flex items-center">
        <StatusPicker
          value={issue.status}
          onChange={(s) => {
            if (s === "done") setFlash((f) => f + 1);
            changeStatus(issue, s, document.querySelector<HTMLElement>(`[data-issue-id="${issue.id}"]`));
          }}
        />
      </div>
      <span className={cn("flex min-w-0 flex-1 items-center gap-1.5", done ? "text-muted" : "text-fg")}>
        {issue.parentId && <CornerDownRight className="size-3 shrink-0 text-faint" aria-label="Sub-issue" />}
        <span className="truncate">{issue.title}</span>
      </span>
      <IssueMeta issue={issue} modules={modules} />
      <div className="hidden shrink-0 items-center gap-1 md:flex">
        {issue.labelIds.slice(0, 3).map((id) => {
          const l = labels?.find((x) => x.id === id);
          return l ? <LabelChip key={id} name={l.name} color={l.color} /> : null;
        })}
      </div>
      {showProject && project && (
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-2xs text-muted lg:flex">
          <span style={{ color: project.color }}>{project.icon}</span>
          {project.name}
        </span>
      )}
      <RowTimer target={{ issueId: issue.id }} totalSec={issue.timeSec} className="w-16 justify-end max-sm:w-auto" />
      <span className="w-12 shrink-0 text-right text-2xs text-faint max-sm:hidden">{shortDate(issue.createdAt)}</span>
    </motion.div>
  );
}
