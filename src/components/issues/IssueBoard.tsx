"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLabels, useUpdateIssue } from "@/hooks/data";
import { BOARD_STATUSES, STATUS_META, type Status } from "@/lib/constants";
import type { IssueDTO, ModuleDTO, ProjectDTO } from "@/lib/types";
import { between, cn } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";
import { RowTimer } from "../timer/InlineTimer";
import { PriorityIcon, StatusIcon } from "./icons";
import { LabelChip } from "./pickers";
import { IssueMeta } from "./IssueList";

type Columns = Record<Status, number[]>;

function buildColumns(issues: IssueDTO[]): Columns {
  const cols = { backlog: [], todo: [], in_progress: [], done: [], canceled: [] } as Columns;
  [...issues]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .forEach((i) => cols[i.status].push(i.id));
  return cols;
}

const dropAnimation: DropAnimation = {
  duration: 260,
  easing: "cubic-bezier(0.18, 1.25, 0.4, 1)",
};

export function IssueBoard({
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
  const update = useUpdateIssue();
  const byId = useMemo(() => new Map(issues.map((i) => [i.id, i])), [issues]);
  const [cols, setCols] = useState<Columns>(() => buildColumns(issues));
  const [activeId, setActiveId] = useState<number | null>(null);
  const [fromStatus, setFromStatus] = useState<Status | null>(null);
  const openCreate = useUI((s) => s.openCreate);

  // Re-sync from server data whenever we're not mid-drag.
  useEffect(() => {
    if (activeId == null) setCols(buildColumns(issues));
  }, [issues, activeId]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Touch: press and hold to pick a card up, so a normal swipe still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findCol = (id: number | string): Status | undefined => {
    if (typeof id === "string" && id.startsWith("col:")) return id.slice(4) as Status;
    return (Object.keys(cols) as Status[]).find((s) => cols[s].includes(Number(id)));
  };

  const onDragStart = (e: DragStartEvent) => {
    setActiveId(Number(e.active.id));
    setFromStatus(findCol(e.active.id) ?? null);
    sfx().click();
  };

  const onDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) return;
    const from = findCol(active.id);
    const to = findCol(over.id);
    if (!from || !to || from === to) return;
    setCols((c) => {
      const id = Number(active.id);
      const target = c[to].filter((x) => x !== id);
      const overIdx = typeof over.id === "string" ? target.length : target.indexOf(Number(over.id));
      target.splice(overIdx < 0 ? target.length : overIdx, 0, id);
      return { ...c, [from]: c[from].filter((x) => x !== id), [to]: target };
    });
  };

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    const id = Number(active.id);
    setActiveId(null);
    if (!over) return;
    const col = findCol(active.id);
    if (!col) return;
    let list = cols[col];
    const oldIdx = list.indexOf(id);
    const overIdx = typeof over.id === "string" ? list.length - 1 : list.indexOf(Number(over.id));
    if (overIdx >= 0 && oldIdx !== overIdx) {
      list = [...list];
      list.splice(oldIdx, 1);
      list.splice(overIdx, 0, id);
      setCols((c) => ({ ...c, [col]: list }));
    }
    const idx = list.indexOf(id);
    const prev = byId.get(list[idx - 1])?.sortOrder;
    const next = byId.get(list[idx + 1])?.sortOrder;
    const issue = byId.get(id)!;
    const sortOrder = between(prev, next);
    const statusChanged = col !== fromStatus;
    if (!statusChanged && Math.abs(sortOrder - issue.sortOrder) < 1e-9) return;

    const el = document.querySelector(`[data-card-id="${id}"]`)?.getBoundingClientRect();
    const origin = el ? { x: (el.left + el.width / 2) / window.innerWidth, y: el.top / window.innerHeight } : undefined;
    if (statusChanged && col === "done") sfx().swoosh();
    else sfx().pop();
    update.mutate({ id, patch: statusChanged ? { status: col, sortOrder } : { sortOrder }, origin });
  };

  const active = activeId != null ? byId.get(activeId) : null;
  const showCanceled = cols.canceled.length > 0;
  const statuses = showCanceled ? [...BOARD_STATUSES, "canceled" as Status] : BOARD_STATUSES;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="flex h-full gap-3 overflow-x-auto overscroll-x-contain p-4 max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4 max-md:px-4">
        {statuses.map((s) => (
          <Column key={s} status={s} ids={cols[s]} onAdd={() => openCreate({ status: s, projectId: defaultProjectId, moduleId: defaultModuleId })}>
            {cols[s].map((id) => {
              const issue = byId.get(id);
              return issue ? (
                <SortableCard key={id} issue={issue} project={projects.find((p) => p.id === issue.projectId)} showProject={showProject} modules={modules} />
              ) : null;
            })}
          </Column>
        ))}
      </div>
      <DragOverlay dropAnimation={dropAnimation}>
        {active ? (
          <motion.div initial={{ rotate: 0, scale: 1 }} animate={{ rotate: 2.5, scale: 1.04 }} transition={{ type: "spring", stiffness: 400, damping: 20 }}>
            <Card issue={active} project={projects.find((p) => p.id === active.projectId)} showProject={showProject} modules={modules} overlay />
          </motion.div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({ status, ids, children, onAdd }: { status: Status; ids: number[]; children: React.ReactNode; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });
  return (
    <div className="flex w-[300px] shrink-0 snap-start flex-col max-md:w-[min(300px,calc(100vw-3.5rem))]">
      <div className="group flex h-8 items-center gap-2 px-1.5 text-[13px]">
        <StatusIcon status={status} />
        <span className="font-medium text-fg">{STATUS_META[status].label}</span>
        <span className="text-faint">{ids.length}</span>
        <button onClick={onAdd} className="ml-auto rounded p-1 text-faint opacity-0 hover:bg-surface-3 hover:text-fg group-hover:opacity-100">
          <Plus className="size-3.5" />
        </button>
      </div>
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            "flex min-h-24 flex-1 flex-col gap-1.5 rounded-lg p-1.5 transition-colors",
            isOver ? "bg-accent/5 ring-1 ring-accent/30" : "bg-surface-2/30",
            status === "done" && isOver && "bg-accent/10",
          )}
        >
          {children}
        </div>
      </SortableContext>
    </div>
  );
}

function SortableCard({ issue, project, showProject, modules }: { issue: IssueDTO; project?: ProjectDTO; showProject?: boolean; modules?: ModuleDTO[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: issue.id,
    transition: { duration: 220, easing: "cubic-bezier(0.25, 1, 0.5, 1)" },
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      className={cn("outline-none", isDragging && "opacity-30")}
    >
      <Card issue={issue} project={project} showProject={showProject} modules={modules} />
    </div>
  );
}

function Card({
  issue,
  project,
  showProject,
  modules,
  overlay,
}: {
  issue: IssueDTO;
  project?: ProjectDTO;
  showProject?: boolean;
  modules?: ModuleDTO[];
  overlay?: boolean;
}) {
  const router = useRouter();
  const { data: labels } = useLabels();
  const selected = useUI((s) => s.selectedIssueId === issue.id);
  const select = useUI((s) => s.select);
  const done = issue.status === "done" || issue.status === "canceled";
  return (
    <div
      data-card-id={issue.id}
      onMouseEnter={() => select(issue.id)}
      onClick={() => router.push(`/issue/${issue.identifier}`)}
      className={cn(
        "group/row cursor-grab rounded-lg border bg-surface p-3 shadow-sm transition-colors active:cursor-grabbing",
        selected ? "border-[#33364a]" : "border-line hover:border-[#2e303a]",
        overlay && "cursor-grabbing border-accent/40 shadow-2xl shadow-black/60",
      )}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono text-2xs text-faint">{issue.identifier}</span>
        {showProject && project && (
          <span className="truncate text-2xs text-faint">
            <span style={{ color: project.color }}>{project.icon}</span> {project.name}
          </span>
        )}
        <RowTimer target={{ issueId: issue.id }} totalSec={issue.timeSec} className="ml-auto" />
      </div>
      <div className={cn("mt-1.5 line-clamp-2 text-[13px] leading-snug", done ? "text-muted" : "text-fg")}>{issue.title}</div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="flex size-5 items-center justify-center rounded border border-line">
          <PriorityIcon priority={issue.priority} size={12} />
        </span>
        {issue.labelIds.slice(0, 3).map((id) => {
          const l = labels?.find((x) => x.id === id);
          return l ? <LabelChip key={id} name={l.name} color={l.color} /> : null;
        })}
        <IssueMeta issue={issue} modules={modules} className="flex-wrap" />
      </div>
    </div>
  );
}
