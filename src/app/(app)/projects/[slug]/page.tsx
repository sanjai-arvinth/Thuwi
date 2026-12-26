"use client";

import { Archive, Boxes, ChevronDown, ChevronRight, Trash } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ActivityTabs } from "@/components/activity/ActivityFeed";
import { IssuesView, ViewToggle } from "@/components/issues/IssuesView";
import { ModuleDates, ModulesGrid } from "@/components/modules/ModulesGrid";
import { ProgressDial } from "@/components/ui/ProgressDial";
import { StatusIcon } from "@/components/issues/icons";
import { BarTimer } from "@/components/timer/InlineTimer";
import { EditableMarkdown } from "@/components/ui/EditableMarkdown";
import { Menu } from "@/components/ui/Menu";
import { PageHeader } from "@/components/ui/PageHeader";
import { useIssues, useModules, useProjectMutations, useProjects } from "@/hooks/data";
import { PROJECT_COLORS, STATUSES, STATUS_META } from "@/lib/constants";
import { cn, formatDuration } from "@/lib/utils";

const ICONS = ["◆", "▲", "●", "■", "★", "✦", "⬢", "◉", "▣", "✿"];

export default function ProjectPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { data: projects = [], isLoading } = useProjects();
  const project = projects.find((p) => p.slug === slug);
  const { data: issues = [] } = useIssues(project?.id);
  const { data: modules = [] } = useModules(project?.id);
  const { update, remove } = useProjectMutations();
  const [tab, setTab] = useState<"issues" | "modules" | "overview">("issues");
  /** "all" | "none" | module id */
  const [moduleFilter, setModuleFilter] = useState<"all" | "none" | number>("all");

  if (isLoading) return <div className="p-6 text-faint">Loading…</div>;
  if (!project) return <div className="p-6 text-muted">Project not found.</div>;

  const counted = issues.filter((i) => i.status !== "canceled");
  const total = counted.length;
  const done = counted.filter((i) => i.status === "done").length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const shown =
    moduleFilter === "all" ? issues : moduleFilter === "none" ? issues.filter((i) => !i.moduleId) : issues.filter((i) => i.moduleId === moduleFilter);
  const filterLabel =
    moduleFilter === "all" ? "All modules" : moduleFilter === "none" ? "No module" : (modules.find((m) => m.id === moduleFilter)?.name ?? "All modules");

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        wrap
        right={
          <>
            <BarTimer target={{ projectId: project.id }} totalSec={project.timeSec} label="Total time on this project" />
            {tab === "issues" && modules.length > 0 && (
              <Menu
                align="end"
                width={220}
                items={[
                  { key: "all", label: "All modules", selected: moduleFilter === "all" },
                  ...modules.map((m) => ({ key: String(m.id), label: m.name, icon: <Boxes className="size-3.5 text-muted" />, hint: `${m.pct}%`, selected: moduleFilter === m.id })),
                  { key: "none", label: "No module", selected: moduleFilter === "none" },
                ]}
                onSelect={(k) => setModuleFilter(k === "all" || k === "none" ? k : Number(k))}
                trigger={(p) => (
                  <button
                    {...p}
                    className={cn(
                      "flex h-7 max-w-44 items-center gap-1.5 rounded-md border px-2 text-xs",
                      moduleFilter === "all" ? "border-line bg-surface text-fg-2" : "border-accent/40 bg-accent/10 text-fg",
                    )}
                  >
                    <Boxes className="size-3.5 shrink-0" />
                    <span className="truncate max-sm:hidden">{filterLabel}</span>
                    <ChevronDown className="size-3 shrink-0 text-faint" />
                  </button>
                )}
              />
            )}
            {tab === "issues" && <ViewToggle scope={project.slug} />}
          </>
        }
      >
        <Menu
          width={180}
          items={[
            ...ICONS.map((i) => ({ key: `i:${i}`, label: `Icon ${i}`, icon: <span style={{ color: project.color }}>{i}</span> })),
            ...PROJECT_COLORS.map((c) => ({ key: `c:${c}`, label: "Color", icon: <span className="size-2.5 rounded-full" style={{ background: c }} />, hint: c })),
          ]}
          onSelect={(k) => {
            const [kind, v] = String(k).split(/:(.*)/);
            update.mutate({ id: project.id, patch: kind === "i" ? { icon: v } : { color: v } });
          }}
          trigger={(p) => (
            <button
              {...p}
              className="flex size-6 items-center justify-center rounded-md text-xs"
              style={{ color: project.color, background: `${project.color}1f` }}
              title="Change icon / color"
            >
              {project.icon}
            </button>
          )}
        />
        <input
          key={project.id}
          defaultValue={project.name}
          onBlur={(e) => e.target.value.trim() && e.target.value !== project.name && update.mutate({ id: project.id, patch: { name: e.target.value.trim() } })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="min-w-0 max-w-64 flex-1 bg-transparent font-medium text-fg outline-none sm:flex-none"
        />
        <div className="ml-2 flex h-7 shrink-0 items-center rounded-md p-0.5 max-sm:ml-0">
          {(["issues", "modules", "overview"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn("h-6 rounded px-2.5 text-xs capitalize max-sm:px-1.5", tab === t ? "bg-surface-3 text-fg" : "text-muted hover:text-fg-2")}
            >
              {t}
              {t === "modules" && modules.length > 0 && <span className="ml-1 font-mono text-2xs text-faint">{modules.length}</span>}
            </button>
          ))}
        </div>
      </PageHeader>

      {tab === "issues" ? (
        <div className="min-h-0 flex-1">
          <IssuesView
            scope={project.slug}
            issues={shown}
            projects={projects}
            modules={moduleFilter === "all" ? modules : undefined}
            defaultProjectId={project.id}
            defaultModuleId={typeof moduleFilter === "number" ? moduleFilter : undefined}
          />
        </div>
      ) : tab === "modules" ? (
        <div className="min-h-0 flex-1">
          <ModulesGrid modules={modules} project={project} />
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-10 px-8 py-8 max-sm:px-4 max-sm:py-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{project.name}</h1>
            <div className="mt-4">
              <EditableMarkdown
                value={project.description}
                onSave={(description) => update.mutate({ id: project.id, patch: { description } })}
                placeholder="Describe the goal of this project…"
              />
            </div>
            <h2 className="mb-3 mt-10 text-[13px] font-medium text-fg">Activity</h2>
            <ActivityTabs projectId={project.id} showIssue />
          </div>
          <aside className="space-y-6 text-xs">
            <div>
              <div className="mb-2 text-faint">Progress</div>
              <div className="flex items-center gap-3">
                <ProgressDial pct={pct} size={64} />
                <div className="text-fg-2">
                  <div className="font-mono text-sm">
                    {done}/{total}
                  </div>
                  <div className="text-2xs text-faint">issues done</div>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {STATUSES.map((s) => (
                  <div key={s} className="flex items-center gap-2 text-fg-2">
                    <StatusIcon status={s} size={12} />
                    <span className="flex-1">{STATUS_META[s].label}</span>
                    <span className="font-mono text-faint">{project.counts[s]}</span>
                  </div>
                ))}
              </div>
            </div>
            {modules.length > 0 && (
              <div>
                <div className="mb-2 text-faint">Modules</div>
                <div className="space-y-1">
                  {modules.map((m) => (
                    <Link
                      key={m.id}
                      href={`/projects/${project.slug}/modules/${m.id}`}
                      className="flex items-center gap-2 rounded-md px-1 py-1 text-fg-2 hover:bg-surface-2"
                    >
                      <ProgressDial pct={m.pct} size={22} label={false} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{m.name}</span>
                        <ModuleDates m={m} />
                      </span>
                      <span className="font-mono text-2xs text-faint">{m.pct}%</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <div>
              <div className="mb-2 text-faint">Time</div>
              <div className="flex justify-between text-fg-2">
                <span>This week</span>
                <span className="font-mono">{formatDuration(project.weekSec)}</span>
              </div>
              <div className="mt-1 flex justify-between text-fg-2">
                <span>All time</span>
                <span className="font-mono">{formatDuration(project.timeSec)}</span>
              </div>
            </div>
            <div className="space-y-1 border-t border-line-soft pt-4">
              <button
                onClick={() => {
                  update.mutate({ id: project.id, patch: { archived: !project.archived } });
                  if (!project.archived) router.push("/");
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-muted hover:bg-surface-2 hover:text-fg"
              >
                <Archive className="size-3.5" /> {project.archived ? "Unarchive" : "Archive project"}
              </button>
              <button
                onClick={() => {
                  if (confirm(`Delete "${project.name}" and all its issues? Logged time is kept in your totals.`)) {
                    remove.mutate(project.id);
                    router.push("/");
                  }
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-muted hover:bg-hp/10 hover:text-hp"
              >
                <Trash className="size-3.5" /> Delete project
              </button>
            </div>
            <Link href="/issues" className="flex items-center gap-1 text-faint hover:text-fg-2">
              All issues <ChevronRight className="size-3" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
