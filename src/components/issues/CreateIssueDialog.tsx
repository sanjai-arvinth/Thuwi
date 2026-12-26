"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCreateIssue, useIssues, useProjects } from "@/hooks/data";
import type { Priority, Status } from "@/lib/constants";
import { sfx } from "@/sfx/sound-engine";
import { useFx } from "@/stores/fx";
import { useUI } from "@/stores/ui";
import { Dialog } from "../ui/Dialog";
import { Switch } from "../ui/Switch";
import { Kbd } from "../ui/Kbd";
import { DuePicker, LabelPicker, ModulePicker, PriorityPicker, ProjectPicker, StatusPicker } from "./pickers";

export function CreateIssueDialog() {
  const open = useUI((s) => s.createOpen);
  const defaults = useUI((s) => s.createDefaults);
  const close = useUI((s) => s.closeCreate);
  const { data: projects = [] } = useProjects();
  const create = useCreateIssue();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState<number | undefined>();
  const [status, setStatus] = useState<Status>("todo");
  const [priority, setPriority] = useState<Priority>(0);
  const [labelIds, setLabelIds] = useState<number[]>([]);
  const [moduleId, setModuleId] = useState<number | null>(null);
  const [dueDay, setDueDay] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const { data: allIssues = [] } = useIssues();
  const parent = defaults.parentId ? allIssues.find((i) => i.id === defaults.parentId) : undefined;
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setStatus(defaults.status ?? "todo");
    setPriority(defaults.priority ?? 0);
    setLabelIds([]);
    setModuleId(defaults.moduleId ?? null);
    setDueDay(null);
    setProjectId(defaults.projectId ?? projects.find((p) => !p.archived)?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Opened before the projects had loaded (e.g. right after the app starts): pick one once they arrive.
  useEffect(() => {
    if (!open || projectId !== undefined) return;
    const first = projects.find((p) => !p.archived);
    if (first) setProjectId(defaults.projectId ?? first.id);
  }, [open, projectId, projects, defaults.projectId]);

  const project = projects.find((p) => p.id === projectId);

  const submit = () => {
    if (!title.trim() || !projectId) return;
    sfx().pop();
    create.mutate(
      { projectId, title, description, status, priority, labelIds, moduleId, dueDay, parentId: parent?.id ?? null },
      {
        onSuccess: (res) =>
          useFx.getState().toast({ tone: "neutral", title: `Created ${res.data.identifier}`, detail: res.data.title }),
      },
    );
    if (more) {
      setTitle("");
      setDescription("");
      titleRef.current?.focus();
    } else close();
  };

  return (
    <Dialog open={open} onClose={close} top className="max-w-[680px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
      >
        <div className="flex items-center gap-1.5 px-4 pt-3.5 text-xs text-muted">
          {parent ? (
            <span className="flex min-w-0 items-center gap-1.5 text-fg-2">
              <span className="font-mono text-2xs text-faint">{parent.identifier}</span>
              <span className="truncate">{parent.title}</span>
            </span>
          ) : (
            <ProjectPicker
              value={projectId}
              projects={projects}
              onChange={(id) => {
                setProjectId(id);
                if (id !== projectId) setModuleId(null);
              }}
            />
          )}
          <ChevronRight className="size-3 text-faint" />
          <span>{parent ? "New sub-issue" : "New issue"}</span>
        </div>
        <input
          ref={titleRef}
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Issue title"
          className="w-full bg-transparent px-4 pt-3 text-[17px] font-medium text-fg outline-none placeholder:text-faint"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add description… (markdown supported)"
          rows={4}
          className="w-full resize-none bg-transparent px-4 pt-2 text-[13.5px] leading-relaxed text-fg-2 outline-none placeholder:text-faint"
        />
        <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3">
          <StatusPicker value={status} onChange={setStatus} variant="chip" />
          <PriorityPicker value={priority} onChange={setPriority} variant="chip" />
          <LabelPicker value={labelIds} onChange={setLabelIds} />
          {!parent && <ModulePicker projectId={projectId} value={moduleId} onChange={setModuleId} />}
          <DuePicker value={dueDay} onChange={setDueDay} />
        </div>
        <div className="flex items-center gap-3 border-t border-line px-4 py-2.5">
          <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-muted">
            <Switch size="sm" on={more} onChange={setMore} />
            Create more
          </label>
          <span className="ml-auto flex items-center gap-1 text-2xs text-faint [@media(hover:none)]:invisible">
            <Kbd>Ctrl</Kbd>
            <Kbd>↵</Kbd>
          </span>
          <button
            type="submit"
            disabled={!title.trim() || !project}
            className="h-7 rounded-md bg-accent px-3 text-xs font-medium text-white shadow-[0_0_0_1px_rgba(255,255,255,0.08)_inset] transition hover:bg-[#6b77e0] disabled:opacity-40"
          >
            Create issue
          </button>
        </div>
      </form>
    </Dialog>
  );
}
