"use client";

import { Boxes, CalendarDays, Tag, X } from "lucide-react";
import { useState } from "react";
import { useLabels, useModules } from "@/hooks/data";
import { PRIORITIES, PRIORITY_META, STATUSES, STATUS_META, type Priority, type Status } from "@/lib/constants";
import { addDays, dayKey } from "@/lib/day";
import type { IssueDTO, ProjectDTO } from "@/lib/types";
import { cn, dayDiff, formatDay } from "@/lib/utils";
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

export function ModulePicker({
  projectId,
  value,
  onChange,
  variant = "chip",
  disabled,
}: {
  projectId: number | undefined;
  value: number | null | undefined;
  onChange: (id: number | null) => void;
  variant?: "chip" | "row";
  /** Sub-issues follow their parent's module. */
  disabled?: string;
}) {
  const { data: modules = [] } = useModules(projectId);
  const cur = modules.find((m) => m.id === value);
  const cls = cn(
    variant === "chip" && chip,
    variant === "row" && "flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2",
    disabled && "pointer-events-none opacity-70",
  );
  if (disabled)
    return (
      <span className={cls} title={disabled}>
        <Boxes className="size-3.5 text-muted" />
        <span className="truncate">{cur?.name ?? "No module"}</span>
      </span>
    );
  return (
    <Menu
      filter={modules.length > 6}
      placeholder="Module…"
      items={[
        { key: 0, label: "No module", icon: <Boxes className="size-3.5 text-faint" />, selected: !value },
        ...modules.map((m) => ({
          key: m.id,
          label: m.name,
          search: m.name,
          icon: <Boxes className="size-3.5 text-muted" />,
          hint: `${m.pct}%`,
          selected: m.id === value,
        })),
      ]}
      onSelect={(k) => onChange(Number(k) || null)}
      trigger={(p) => (
        <button {...p} type="button" className={cls}>
          <Boxes className="size-3.5 text-muted" />
          <span className={cn("truncate", !cur && variant === "row" && "text-muted")}>{cur?.name ?? (variant === "chip" ? "Module" : "No module")}</span>
        </button>
      )}
    />
  );
}

/** Colour + words for a due day: overdue is red, today/tomorrow warm, later quiet. */
export function dueTone(day: string, today = dayKey()) {
  const n = dayDiff(today, day);
  if (n < 0) return { cls: "text-hp", label: n === -1 ? "Yesterday" : `${formatDay(day)}`, overdue: true };
  if (n === 0) return { cls: "text-flame", label: "Today", overdue: false };
  if (n === 1) return { cls: "text-warn", label: "Tomorrow", overdue: false };
  return { cls: "text-muted", label: formatDay(day), overdue: false };
}

export function DueChip({ day, done, className }: { day: string | null; done?: boolean; className?: string }) {
  if (!day) return null;
  const t = dueTone(day);
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-line px-1.5 text-2xs",
        done ? "text-faint" : t.cls,
        className,
      )}
      title={`Due ${formatDay(day, { weekday: true })}${t.overdue && !done ? " · overdue" : ""}`}
    >
      <CalendarDays className="size-3" />
      {t.label}
    </span>
  );
}

export function DuePicker({
  value,
  onChange,
  variant = "chip",
  label = "Due date",
  neutral,
}: {
  value: string | null | undefined;
  onChange: (day: string | null) => void;
  variant?: "chip" | "row";
  label?: string;
  /** Don't colour past days as overdue (e.g. a start date). */
  neutral?: boolean;
}) {
  const [custom, setCustom] = useState(false);
  const today = dayKey();
  const weekday = new Date().getDay();
  const nextMonday = addDays(today, ((8 - weekday) % 7) || 7);
  const quick = [
    { key: "today", label: "Today", day: today },
    { key: "tomorrow", label: "Tomorrow", day: addDays(today, 1) },
    { key: "3d", label: "In 3 days", day: addDays(today, 3) },
    { key: "nextweek", label: "Next week", day: nextMonday },
    { key: "2w", label: "In 2 weeks", day: addDays(today, 14) },
  ];
  const tone = value && !neutral ? dueTone(value) : null;
  if (custom)
    return (
      <input
        type="date"
        autoFocus
        defaultValue={value ?? ""}
        onChange={(e) => {
          if (e.target.value) onChange(e.target.value);
        }}
        onBlur={() => setCustom(false)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter" || e.key === "Escape") setCustom(false);
        }}
        className="h-7 rounded-md border border-accent/50 bg-surface px-2 text-xs text-fg outline-none [color-scheme:dark]"
      />
    );
  return (
    <Menu
      width={220}
      items={[
        ...quick.map((q) => ({ key: q.key, label: q.label, hint: formatDay(q.day), icon: <CalendarDays className="size-3.5 text-muted" />, selected: q.day === value })),
        { key: "custom", label: "Pick a date…", icon: <CalendarDays className="size-3.5 text-muted" /> },
        ...(value ? [{ key: "clear", label: "Remove date", icon: <X className="size-3.5" />, danger: true }] : []),
      ]}
      onSelect={(k) => {
        if (k === "custom") setCustom(true);
        else if (k === "clear") onChange(null);
        else onChange(quick.find((q) => q.key === k)!.day);
      }}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          className={cn(
            variant === "chip" && chip,
            variant === "row" && "flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2",
          )}
        >
          <CalendarDays className={cn("size-3.5", tone ? tone.cls : "text-muted")} />
          <span className={cn("truncate", !value && variant === "row" && "text-muted", tone?.overdue && "text-hp")}>
            {value ? formatDay(value, { weekday: variant === "row" }) : label}
          </span>
        </button>
      )}
    />
  );
}

/** Pick one or many issues (type to filter). Done & canceled issues are left out. */
export function IssuePicker({
  issues,
  projects,
  value,
  onChange,
  multi,
  trigger,
  exclude = [],
  width = 320,
  placeholder = "Search issues…",
}: {
  issues: IssueDTO[];
  projects: ProjectDTO[];
  value: number[];
  onChange: (ids: number[]) => void;
  multi?: boolean;
  trigger: Parameters<typeof Menu>[0]["trigger"];
  exclude?: number[];
  width?: number;
  placeholder?: string;
}) {
  const open = issues
    .filter((i) => (i.status !== "done" && i.status !== "canceled") || value.includes(i.id))
    .filter((i) => !exclude.includes(i.id))
    .sort((a, b) => Number(value.includes(b.id)) - Number(value.includes(a.id)) || (a.status === "in_progress" ? -1 : 0) - (b.status === "in_progress" ? -1 : 0) || b.updatedAt - a.updatedAt);
  return (
    <Menu
      multi={multi}
      filter
      width={width}
      placeholder={placeholder}
      items={open.map((i) => {
        const p = projects.find((x) => x.id === i.projectId);
        return {
          key: i.id,
          label: (
            <span className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 font-mono text-2xs text-faint">{i.identifier}</span>
              <span className="truncate">{i.title}</span>
            </span>
          ),
          search: `${i.identifier} ${i.title} ${p?.name ?? ""}`,
          icon: <StatusIcon status={i.status} />,
          hint: p ? <span style={{ color: p.color }}>{p.icon}</span> : undefined,
          selected: value.includes(i.id),
        };
      })}
      onSelect={(k) => {
        const id = Number(k);
        if (!multi) return onChange([id]);
        onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
      }}
      trigger={trigger}
    />
  );
}
