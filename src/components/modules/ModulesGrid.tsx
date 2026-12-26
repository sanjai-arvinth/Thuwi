"use client";

import { AnimatePresence, motion } from "motion/react";
import { Boxes, CalendarDays, Clock, MoreHorizontal, Plus, Trash } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DuePicker, dueTone } from "@/components/issues/pickers";
import { StatusIcon } from "@/components/issues/icons";
import { Menu } from "@/components/ui/Menu";
import { ProgressDial } from "@/components/ui/ProgressDial";
import { useModuleMutations } from "@/hooks/data";
import type { ModuleDTO, ProjectDTO } from "@/lib/types";
import { cn, formatDay, formatDuration } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";

/** "Dec 20 → Jan 15", with the target in red when it's passed and the module isn't finished. */
export function ModuleDates({ m, className }: { m: ModuleDTO; className?: string }) {
  if (!m.startDay && !m.targetDay) return null;
  const late = m.targetDay && m.pct < 100 && dueTone(m.targetDay).overdue;
  return (
    <span className={cn("inline-flex items-center gap-1 text-2xs text-faint", className)}>
      <CalendarDays className="size-3" />
      {m.startDay && formatDay(m.startDay)}
      {m.startDay && m.targetDay && " → "}
      {m.targetDay && <span className={cn(late && "text-hp")}>{formatDay(m.targetDay)}</span>}
      {late && <span className="text-hp"> · late</span>}
    </span>
  );
}

export function ModuleCard({ m, project }: { m: ModuleDTO; project: ProjectDTO }) {
  const { remove } = useModuleMutations();
  const open = m.counts.todo + m.counts.in_progress + m.counts.backlog;
  return (
    <motion.div layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} className="group relative">
      <Link
        href={`/projects/${project.slug}/modules/${m.id}`}
        className="flex h-full flex-col gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-[#2e303a] hover:bg-surface-2/40"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-2xs text-faint">
              <Boxes className="size-3" /> Module
            </div>
            <div className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-snug text-fg">{m.name}</div>
            <ModuleDates m={m} className="mt-1" />
          </div>
          <ProgressDial pct={m.pct} size={58} />
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted">
          <span className="flex items-center gap-1">
            <StatusIcon status="done" size={11} />
            {m.done}/{m.total} done
          </span>
          {m.counts.in_progress > 0 && (
            <span className="flex items-center gap-1">
              <StatusIcon status="in_progress" size={11} />
              {m.counts.in_progress} in progress
            </span>
          )}
          {open === 0 && m.total === 0 && <span className="text-faint">No issues yet</span>}
          {m.timeSec > 0 && (
            <span className="ml-auto flex items-center gap-1 font-mono text-faint">
              <Clock className="size-3" />
              {formatDuration(m.timeSec)}
            </span>
          )}
        </div>
        {/* Status mix: one thin bar, segmented like Plane's module progress. */}
        {m.total > 0 && (
          <div className="flex h-1 gap-0.5 overflow-hidden rounded-full">
            {(["done", "in_progress", "todo", "backlog"] as const).map((s) =>
              m.counts[s] ? (
                <span
                  key={s}
                  className={cn("h-full rounded-full", s === "done" ? "bg-ok" : s === "in_progress" ? "bg-warn" : s === "todo" ? "bg-fg-2/40" : "bg-surface-3")}
                  style={{ flex: m.counts[s] }}
                  title={`${m.counts[s]} ${s.replace("_", " ")}`}
                />
              ) : null,
            )}
          </div>
        )}
      </Link>
      <div className="absolute right-[78px] top-3 opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <Menu
          align="end"
          width={180}
          items={[{ key: "delete", label: "Delete module", icon: <Trash className="size-3.5" />, danger: true }]}
          onSelect={() => {
            if (confirm(`Delete module "${m.name}"? Its issues stay in the project.`)) remove.mutate(m.id);
          }}
          trigger={(p) => (
            <button {...p} className="rounded p-1 text-faint hover:bg-surface-3 hover:text-fg" aria-label="Module options">
              <MoreHorizontal className="size-4" />
            </button>
          )}
        />
      </div>
    </motion.div>
  );
}

export function NewModuleForm({ projectId, onDone, autoFocus = true }: { projectId: number; onDone?: () => void; autoFocus?: boolean }) {
  const { create } = useModuleMutations();
  const [name, setName] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const n = name.trim();
        if (!n) return;
        sfx().pop();
        create.mutate({ projectId, name: n, targetDay: target });
        setName("");
        setTarget(null);
        onDone?.();
      }}
      className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-surface p-4"
    >
      <input
        autoFocus={autoFocus}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") onDone?.();
        }}
        placeholder="Module name — e.g. Unit 3 · Thermodynamics"
        className="bg-transparent text-[14px] font-medium text-fg outline-none placeholder:text-faint"
      />
      <div className="flex flex-wrap items-center gap-2">
        <DuePicker value={target} onChange={setTarget} label="Target date" />
        <div className="ml-auto flex gap-1.5">
          {onDone && (
            <button type="button" onClick={onDone} className="h-7 rounded-md px-2.5 text-xs text-muted hover:text-fg">
              Cancel
            </button>
          )}
          <button disabled={!name.trim()} className="h-7 rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-[#6b77e0] disabled:opacity-40">
            Create module
          </button>
        </div>
      </div>
    </form>
  );
}

export function ModulesGrid({ modules, project }: { modules: ModuleDTO[]; project: ProjectDTO }) {
  const [adding, setAdding] = useState(false);
  const total = modules.reduce((a, m) => a + m.total, 0);
  const done = modules.reduce((a, m) => a + m.done, 0);
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-6 max-sm:px-3">
      <div className="mb-4 flex items-center gap-3">
        <div>
          <h2 className="text-[13px] font-medium text-fg">Modules</h2>
          <p className="text-2xs text-faint">
            Break the project into units, chapters or milestones.{" "}
            {modules.length > 0 && `${done}/${total} issues done across ${modules.length} module${modules.length === 1 ? "" : "s"}.`}
          </p>
        </div>
        <button
          onClick={() => setAdding(true)}
          className="ml-auto flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-[#6b77e0]"
        >
          <Plus className="size-3.5" /> New module
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence>{adding && <NewModuleForm key="new" projectId={project.id} onDone={() => setAdding(false)} />}</AnimatePresence>
        <AnimatePresence initial={false}>
          {modules.map((m) => (
            <ModuleCard key={m.id} m={m} project={project} />
          ))}
        </AnimatePresence>
      </div>
      {modules.length === 0 && !adding && (
        <button
          onClick={() => setAdding(true)}
          className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-line px-6 py-12 text-center text-muted hover:border-[#2e303a] hover:text-fg-2"
        >
          <Boxes className="size-6 text-faint" />
          <span className="text-[13px]">No modules yet</span>
          <span className="max-w-sm text-2xs text-faint">
            Group issues into modules (Project → Module → Issue → Sub-issue). Each module shows its progress as a dial.
          </span>
        </button>
      )}
    </div>
  );
}
