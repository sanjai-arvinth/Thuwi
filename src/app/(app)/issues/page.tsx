"use client";

import { Layers } from "lucide-react";
import { IssuesView, ViewToggle } from "@/components/issues/IssuesView";
import { PageHeader } from "@/components/ui/PageHeader";
import { useIssues, useProjects } from "@/hooks/data";

export default function AllIssuesPage() {
  const { data: issues = [], isLoading } = useIssues();
  const { data: projects = [] } = useProjects();
  const open = issues.filter((i) => i.status !== "done" && i.status !== "canceled").length;
  return (
    <div className="flex h-full flex-col">
      <PageHeader right={<ViewToggle scope="all" />}>
        <Layers className="size-4 text-muted" />
        <span className="font-medium text-fg">All issues</span>
        <span className="text-faint">{open} open</span>
      </PageHeader>
      <div className="min-h-0 flex-1">
        {isLoading ? <div className="p-6 text-faint">Loading…</div> : <IssuesView scope="all" issues={issues} projects={projects} showProject />}
      </div>
    </div>
  );
}
