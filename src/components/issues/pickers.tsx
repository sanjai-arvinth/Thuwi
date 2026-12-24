"use client";

import { Tag } from "lucide-react";
import { useLabels } from "@/hooks/data";
import { PRIORITIES, PRIORITY_META, STATUSES, STATUS_META, type Priority, type Status } from "@/lib/constants";
import type { ProjectDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Menu } from "../ui/Menu";
import { PriorityIcon, StatusIcon } from "./icons";

const chip =
  "inline-flex h-6 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-xs text-fg-2 hover:border-[#2e303a] hover:text-fg";

export function StatusPicker({
  value,
  onChange,
  variant = "icon",
}: {
  value: Status;
  onChange: (s: Status) => void;
  variant?: "icon" | "chip" | "row";
}) {
  return (
    <Menu
      items={STATUSES.map((s, i) => ({
        key: s,
        label: STATUS_META[s].label,
        icon: <StatusIcon status={s} />,
        selected: s === value,
        hint: i + 1,
      }))}
      onSelect={(k) => onChange(k as Status)}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          title={`Status: ${STATUS_META[value].label}`}
          className={cn(
            variant === "icon" && "flex size-6 items-center justify-center rounded hover:bg-surface-3",
            variant === "chip" && chip,
            variant === "row" && "flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2",
          )}
        >
          <StatusIcon status={value} />
          {variant !== "icon" && <span>{STATUS_META[value].label}</span>}
        </button>
      )}
    />
  );
}

export function PriorityPicker({
  value,
  onChange,
  variant = "icon",
}: {
  value: Priority;
  onChange: (p: Priority) => void;
  variant?: "icon" | "chip" | "row";
}) {
  return (
    <Menu
      items={PRIORITIES.map((p, i) => ({
        key: p,
        label: PRIORITY_META[p].label,
        icon: <PriorityIcon priority={p} />,
        selected: p === value,
        hint: i + 1,
      }))}
      onSelect={(k) => onChange(Number(k) as Priority)}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          title={`Priority: ${PRIORITY_META[value].label}`}
          className={cn(
            variant === "icon" && "flex size-6 items-center justify-center rounded hover:bg-surface-3",
            variant === "chip" && chip,
            variant === "row" && "flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2",
          )}
        >
          <PriorityIcon priority={value} />
          {variant !== "icon" && <span>{value === 0 && variant === "chip" ? "Priority" : PRIORITY_META[value].label}</span>}
        </button>
      )}
    />
  );
}

export function LabelPicker({
  value,
  onChange,
  variant = "chip",
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  variant?: "chip" | "row";
}) {
  const { data: labels } = useLabels();
  const selected = labels?.filter((l) => value.includes(l.id)) ?? [];
  return (
    <Menu
      multi
      filter
      placeholder="Labels…"
      items={(labels ?? []).map((l) => ({
        key: l.id,
        label: l.name,
        search: l.name,
        icon: <span className="size-2 rounded-full" style={{ background: l.color }} />,
        selected: value.includes(l.id),
      }))}
      onSelect={(k) => {
        const id = Number(k);
        onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
      }}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          className={cn(
            variant === "chip" && chip,
            variant === "row" && "flex min-h-7 w-full flex-wrap items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-fg-2 hover:bg-surface-2",
          )}
        >
          {selected.length === 0 ? (
            <>
              <Tag className="size-3.5 text-muted" />
              <span className={variant === "row" ? "text-muted" : ""}>Labels</span>
            </>
          ) : (
            selected.map((l) => <LabelChip key={l.id} name={l.name} color={l.color} />)
          )}
        </button>
      )}
    />
  );
}

export function ProjectPicker({
  value,
  projects,
  onChange,
  variant = "chip",
}: {
  value: number | undefined;
  projects: ProjectDTO[];
  onChange: (id: number) => void;
  variant?: "chip" | "row";
}) {
  const cur = projects.find((p) => p.id === value);
  return (
    <Menu
      filter
      placeholder="Project…"
      items={projects
        .filter((p) => !p.archived)
        .map((p) => ({
          key: p.id,
          label: p.name,
          search: p.name,
          icon: <span style={{ color: p.color }}>{p.icon}</span>,
          selected: p.id === value,
        }))}
      onSelect={(k) => onChange(Number(k))}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          className={cn(
            variant === "chip" && chip,
            variant === "row" && "flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2",
          )}
        >
          <span style={{ color: cur?.color }}>{cur?.icon ?? "◇"}</span>
          <span className="truncate">{cur?.name ?? "Project"}</span>
        </button>
      )}
    />
  );
}

export function LabelChip({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex h-5 items-center gap-1.5 rounded-full border border-line px-2 text-2xs text-fg-2">
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      {name}
    </span>
  );
}
