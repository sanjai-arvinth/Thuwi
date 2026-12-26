"use client";

import { Columns3, LayoutList } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { isTypingTarget, cn } from "@/lib/utils";
import type { IssueDTO, ModuleDTO, ProjectDTO } from "@/lib/types";
import { useUI } from "@/stores/ui";
import { Kbd } from "../ui/Kbd";
import { IssueBoard } from "./IssueBoard";
import { IssueList, LIST_ORDER } from "./IssueList";

export function ViewToggle({ scope }: { scope: string }) {
  const view = useUI((s) => s.views[scope] ?? "list");
  const setView = useUI((s) => s.setView);
  return (
    <div className="flex h-7 items-center rounded-md border border-line bg-surface p-0.5" title="Toggle view (B)">
      {(["list", "board"] as const).map((v) => (
        <button
          key={v}
          onClick={() => setView(scope, v)}
          className={cn(
            "flex h-full items-center gap-1.5 rounded px-2 text-xs",
            view === v ? "bg-surface-3 text-fg" : "text-muted hover:text-fg-2",
          )}
        >
          {v === "list" ? <LayoutList className="size-3.5" /> : <Columns3 className="size-3.5" />}
          {v === "list" ? "List" : "Board"}
        </button>
      ))}
      <Kbd className="ml-1 mr-0.5 border-none bg-transparent">B</Kbd>
    </div>
  );
}

/** List/board switcher + J/K/Enter/B keyboard layer for any set of issues. */
export function IssuesView({
  scope,
  issues,
  projects,
  modules,
  showProject,
  defaultProjectId,
  defaultModuleId,
}: {
  scope: string;
  issues: IssueDTO[];
  projects: ProjectDTO[];
  modules?: ModuleDTO[];
  showProject?: boolean;
  defaultProjectId?: number;
  defaultModuleId?: number;
}) {
  const view = useUI((s) => s.views[scope] ?? "list");
  const router = useRouter();

  const ordered = useMemo(() => {
    const sorted = [...issues].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return LIST_ORDER.flatMap((s) => sorted.filter((i) => i.status === s));
  }, [issues]);

  useEffect(() => {
    useUI.getState().setVisible(ordered.map((i) => i.id));
  }, [ordered]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      if (ui.paletteOpen || ui.createOpen || ui.shortcutsOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (document.querySelector("[data-menu-panel]")) return;
      const k = e.key.toLowerCase();
      if (k === "b") {
        ui.setView(scope, (ui.views[scope] ?? "list") === "list" ? "board" : "list");
        return;
      }
      const ids = ui.visibleIssueIds;
      if (!ids.length) return;
      const idx = ui.selectedIssueId ? ids.indexOf(ui.selectedIssueId) : -1;
      if (k === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = ids[Math.min(ids.length - 1, idx + 1)];
        ui.select(next);
        document.querySelector(`[data-issue-id="${next}"],[data-card-id="${next}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (k === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = ids[Math.max(0, idx - 1)];
        ui.select(next);
        document.querySelector(`[data-issue-id="${next}"],[data-card-id="${next}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && ui.selectedIssueId) {
        const issue = issues.find((i) => i.id === ui.selectedIssueId);
        if (issue) router.push(`/issue/${issue.identifier}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scope, issues, router]);

  return view === "board" ? (
    <IssueBoard issues={issues} projects={projects} modules={modules} showProject={showProject} defaultProjectId={defaultProjectId} defaultModuleId={defaultModuleId} />
  ) : (
    <IssueList issues={ordered} projects={projects} modules={modules} showProject={showProject} defaultProjectId={defaultProjectId} defaultModuleId={defaultModuleId} />
  );
}
