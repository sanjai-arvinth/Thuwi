"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ChevronRight, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLabels, useUpdateIssue } from "@/hooks/data";
import { STATUS_META, type Status } from "@/lib/constants";
import type { IssueDTO, ProjectDTO } from "@/lib/types";
import { cn, shortDate } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";
import { RowTimer } from "../timer/InlineTimer";
import { StatusIcon } from "./icons";
import { LabelChip, PriorityPicker, StatusPicker } from "./pickers";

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
  showProject,
  defaultProjectId,
}: {
  issues: IssueDTO[];
  projects: ProjectDTO[];
  showProject?: boolean;
  defaultProjectId?: number;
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
                  onClick={() => openCreate({ status, projectId: defaultProjectId })}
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
                      <IssueRow key={issue.id} issue={issue} project={projects.find((p) => p.id === issue.projectId)} showProject={showProject} />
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

function IssueRow({ issue, project, showProject }: { issue: IssueDTO; project?: ProjectDTO; showProject?: boolean }) {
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
      <span className={cn("min-w-0 flex-1 truncate", done ? "text-muted" : "text-fg")}>{issue.title}</span>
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
