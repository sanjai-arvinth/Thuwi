"use client";

import { Boxes, ChevronRight, Clock, Trash } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { IssuesView, ViewToggle } from "@/components/issues/IssuesView";
import { StatusIcon } from "@/components/issues/icons";
import { DuePicker } from "@/components/issues/pickers";
import { ModuleDates } from "@/components/modules/ModulesGrid";
import { EditableMarkdown } from "@/components/ui/EditableMarkdown";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressDial } from "@/components/ui/ProgressDial";
import { useIssues, useModuleMutations, useModules, useProjects } from "@/hooks/data";
import { STATUSES, STATUS_META } from "@/lib/constants";
import { formatDuration } from "@/lib/utils";
import { useUI } from "@/stores/ui";

export default function ModulePage() {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const router = useRouter();
  const { data: projects = [], isLoading } = useProjects();
  const project = projects.find((p) => p.slug === slug);
  const { data: modules = [], isLoading: loadingModules } = useModules(project?.id);
  const { data: issues = [] } = useIssues(project?.id);
  const { update, remove } = useModuleMutations();
  const openCreate = useUI((s) => s.openCreate);
  const m = modules.find((x) => x.id === Number(id));

  if (isLoading || loadingModules) return <div className="p-6 text-faint">Loading…</div>;
  if (!project || !m) return <div className="p-6 text-muted">Module not found.</div>;
  const mine = issues.filter((i) => i.moduleId === m.id);
  const scope = `${project.slug}:m${m.id}`;

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader right={<ViewToggle scope={scope} />}>
        <Link href={`/projects/${project.slug}`} className="flex min-w-0 items-center gap-1.5 text-muted hover:text-fg">
          <span style={{ color: project.color }}>{project.icon}</span>
          <span className="truncate max-sm:hidden">{project.name}</span>
        </Link>
        <ChevronRight className="size-3 shrink-0 text-faint" />
        <Boxes className="size-3.5 shrink-0 text-muted" />
        <input
          key={m.id}
          defaultValue={m.name}
          aria-label="Module name"
          onBlur={(e) => e.target.value.trim() && e.target.value !== m.name && update.mutate({ id: m.id, patch: { name: e.target.value.trim() } })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="min-w-0 max-w-72 flex-1 bg-transparent font-medium text-fg outline-none"
        />
      </PageHeader>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <IssuesView scope={scope} issues={mine} projects={projects} defaultProjectId={project.id} defaultModuleId={m.id} />
          {mine.length === 0 && (
            <div className="px-6 py-10 text-center text-xs text-faint">
              No issues in this module yet.{" "}
              <button onClick={() => openCreate({ projectId: project.id, moduleId: m.id })} className="text-accent-2 hover:underline">
                Create one
              </button>{" "}
              or move issues here from their page.
            </div>
          )}
        </div>

        <aside className="space-y-6 border-line-soft px-5 py-6 text-xs max-lg:order-first max-lg:border-b lg:border-l">
          <div className="flex items-center gap-4">
            <ProgressDial pct={m.pct} size={104} />
            <div className="min-w-0 space-y-1">
              <div className="font-mono text-lg text-fg">
                {m.done}
                <span className="text-faint">/{m.total}</span>
              </div>
              <div className="text-2xs text-faint">issues done{m.counts.canceled ? ` · ${m.counts.canceled} canceled not counted` : ""}</div>
              <ModuleDates m={m} />
            </div>
          </div>
          <div className="space-y-1.5 max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-4 max-lg:space-y-0 max-lg:gap-y-1.5">
            {STATUSES.map((s) => (
              <div key={s} className="flex items-center gap-2 text-fg-2">
                <StatusIcon status={s} size={12} />
                <span className="flex-1">{STATUS_META[s].label}</span>
                <span className="font-mono text-faint">{m.counts[s]}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            <div className="mb-1 text-faint">Dates</div>
            <div className="grid grid-cols-[56px_1fr] items-center gap-1">
              <span className="text-faint">Start</span>
              <DuePicker variant="row" neutral value={m.startDay} label="No start date" onChange={(startDay) => update.mutate({ id: m.id, patch: { startDay } })} />
              <span className="text-faint">Target</span>
              <DuePicker variant="row" value={m.targetDay} label="No target date" onChange={(targetDay) => update.mutate({ id: m.id, patch: { targetDay } })} />
            </div>
          </div>
          <div className="flex justify-between text-fg-2">
            <span className="flex items-center gap-1.5 text-faint">
              <Clock className="size-3.5" /> Time spent
            </span>
            <span className="font-mono">{formatDuration(m.timeSec)}</span>
          </div>
          <div>
            <div className="mb-1 text-faint">Notes</div>
            <EditableMarkdown
              value={m.description}
              onSave={(description) => update.mutate({ id: m.id, patch: { description } })}
              placeholder="What does this module cover?"
            />
          </div>
          <button
            onClick={() => {
              if (confirm(`Delete module "${m.name}"? Its issues stay in ${project.name}.`)) {
                remove.mutate(m.id);
                router.push(`/projects/${project.slug}`);
              }
            }}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-faint hover:bg-hp/10 hover:text-hp"
          >
            <Trash className="size-3.5" /> Delete module
          </button>
        </aside>
      </div>
    </div>
  );
}
