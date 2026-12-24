"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronRight, Flame, Gift, Link2, ListChecks, Minus, Plus, Repeat, Trash, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusIcon } from "@/components/issues/icons";
import { Dialog } from "@/components/ui/Dialog";
import { Menu } from "@/components/ui/Menu";
import { PageHeader } from "@/components/ui/PageHeader";
import { RewardInput } from "@/components/ui/RewardInput";
import { useHabitMutations, useHabits, useIssues, usePlayer, useScoreHabit } from "@/hooks/data";
import { DIFFICULTIES, DIFFICULTY_META, WEEKDAYS, type Difficulty } from "@/lib/constants";
import type { ChecklistItem, HabitDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";

type Kind = HabitDTO["type"];

function originOf(el: HTMLElement | null) {
  const r = el?.getBoundingClientRect();
  return r ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight } : undefined;
}

export default function HabitsPage() {
  const { data: habits = [], isLoading } = useHabits();
  const { data: player } = usePlayer();
  const [editing, setEditing] = useState<HabitDTO | null>(null);

  const dailies = habits.filter((h) => h.type === "daily");
  const due = dailies.filter((d) => d.dueToday);
  const doneCount = due.filter((d) => d.doneToday).length;
  const left = due.length - doneCount;
  const focusLeft = player ? Math.max(0, Math.ceil((player.today.goalSec - player.today.focusSec) / 60)) : 0;

  return (
    <div>
      <PageHeader>
        <Repeat className="size-4 text-muted" />
        <span className="font-medium text-fg">Habits & Dailies</span>
      </PageHeader>

      <AnimatePresence>
        {player && !player.today.qualified && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mx-6 mt-5 flex items-center gap-3 rounded-lg border border-flame/25 bg-gradient-to-r from-flame/10 to-transparent px-4 py-3">
              <Flame className="size-5 animate-flicker text-flame" />
              <div className="text-[13px]">
                <span className="font-medium text-fg">Your {player.streak}-day streak is at risk.</span>{" "}
                <span className="text-muted">
                  Finish {left > 0 ? `${left} more ${left === 1 ? "daily" : "dailies"}` : "your dailies"} or focus {focusLeft} more
                  minutes today to keep it.
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isLoading ? (
        <div className="p-6 text-faint">Loading…</div>
      ) : (
        <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-3">
          <Column
            kind="habit"
            title="Habits"
            subtitle="Tap + for good, − for bad"
            items={habits.filter((h) => h.type === "habit")}
            onEdit={setEditing}
          />
          <Column
            kind="daily"
            title="Dailies"
            subtitle={`${doneCount}/${due.length} done today`}
            progress={due.length ? doneCount / due.length : 0}
            items={dailies}
            onEdit={setEditing}
          />
          <Column kind="todo" title="To-dos" subtitle="One-off tasks" items={habits.filter((h) => h.type === "todo")} onEdit={setEditing} />
        </div>
      )}
      <EditHabit habit={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function Column({
  kind,
  title,
  subtitle,
  items,
  progress,
  onEdit,
}: {
  kind: Kind;
  title: string;
  subtitle: string;
  items: HabitDTO[];
  progress?: number;
  onEdit: (h: HabitDTO) => void;
}) {
  const { create } = useHabitMutations();
  const [text, setText] = useState("");
  const [showDone, setShowDone] = useState(false);
  const active = kind === "todo" ? items.filter((i) => !i.completed) : [...items].sort((a, b) => Number(!a.dueToday) - Number(!b.dueToday));
  const completed = kind === "todo" ? items.filter((i) => i.completed) : [];

  const add = () => {
    const t = text.trim();
    if (!t) return;
    sfx().pop();
    create.mutate({ type: kind, title: t, ...(kind === "habit" ? { up: true, down: true } : {}) });
    setText("");
  };

  return (
    <section className="min-w-0">
      <div className="mb-3 flex items-end justify-between px-1">
        <div>
          <h2 className="text-[14px] font-semibold text-fg">{title}</h2>
          <div className="text-xs text-muted">{subtitle}</div>
        </div>
      </div>
      {progress !== undefined && (
        <div className="mb-3 h-1 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            className={cn("h-full rounded-full", progress >= 1 ? "bg-ok" : "bg-accent")}
            initial={false}
            animate={{ width: `${progress * 100}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>
      )}
      <div className="rounded-xl border border-line bg-surface">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") add();
          }}
          placeholder={`Add a ${kind === "habit" ? "habit" : kind === "daily" ? "daily" : "to-do"}…`}
          className="w-full border-b border-line-soft bg-transparent px-4 py-2.5 text-[13px] text-fg outline-none placeholder:text-faint"
        />
        <div className="p-1.5">
          <AnimatePresence initial={false}>
            {active.map((h) => (
              <motion.div
                key={h.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              >
                {kind === "habit" ? <HabitRow h={h} onEdit={onEdit} /> : <CheckRow h={h} onEdit={onEdit} />}
              </motion.div>
            ))}
          </AnimatePresence>
          {active.length === 0 && <div className="px-3 py-4 text-center text-xs text-faint">Nothing here yet</div>}
        </div>
        {completed.length > 0 && (
          <div className="border-t border-line-soft p-1.5">
            <button onClick={() => setShowDone((s) => !s)} className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-xs text-muted hover:text-fg-2">
              <ChevronRight className={cn("size-3 transition-transform", showDone && "rotate-90")} />
              Completed · {completed.length}
            </button>
            <AnimatePresence initial={false}>
              {showDone &&
                completed.map((h) => (
                  <motion.div key={h.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <CheckRow h={h} onEdit={onEdit} />
                  </motion.div>
                ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  );
}

function Pips({ d }: { d: Difficulty }) {
  const n = DIFFICULTY_META[d].pips;
  return (
    <span className="flex gap-0.5" title={DIFFICULTY_META[d].label}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={cn("size-1 rounded-full", i <= n ? "bg-fg-2/60" : "bg-surface-3")} />
      ))}
    </span>
  );
}

function HabitRow({ h, onEdit }: { h: HabitDTO; onEdit: (h: HabitDTO) => void }) {
  const score = useScoreHabit();
  const [bump, setBump] = useState<{ k: number; dir: "up" | "down" } | null>(null);
  const net = h.upToday - h.downToday;
  const hit = (dir: "up" | "down", el: HTMLElement) => {
    if (dir === "up") sfx().check();
    setBump({ k: Date.now(), dir });
    score.mutate({ id: h.id, direction: dir, origin: originOf(el) });
  };
  return (
    <div className="group flex items-center gap-2 rounded-lg px-1.5 py-1.5 hover:bg-surface-2/60">
      <motion.button
        whileTap={{ scale: 0.85 }}
        disabled={!h.up}
        onClick={(e) => hit("up", e.currentTarget)}
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors",
          h.up ? "border-ok/30 bg-ok/10 text-ok hover:bg-ok/20" : "border-line text-faint/40",
        )}
      >
        <Plus className="size-4" />
      </motion.button>
      <button onClick={() => onEdit(h)} className="min-w-0 flex-1 text-left">
        <div className="truncate text-[13px] text-fg">{h.title}</div>
        <div className="flex items-center gap-2 text-2xs text-faint">
          <Pips d={h.difficulty} />
          {(h.upToday > 0 || h.downToday > 0) && (
            <motion.span key={bump?.k} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className={cn("font-mono", net >= 0 ? "text-ok" : "text-hp")}>
              {h.upToday > 0 && `+${h.upToday}`}
              {h.upToday > 0 && h.downToday > 0 && " "}
              {h.downToday > 0 && `−${h.downToday}`} today
            </motion.span>
          )}
          {h.streak > 1 && (
            <span className="flex items-center gap-0.5 text-flame">
              <Flame className="size-2.5" />
              {h.streak}
            </span>
          )}
        </div>
      </button>
      <motion.button
        whileTap={{ scale: 0.85 }}
        disabled={!h.down}
        onClick={(e) => hit("down", e.currentTarget)}
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors",
          h.down ? "border-hp/30 bg-hp/10 text-hp hover:bg-hp/20" : "border-line text-faint/40",
        )}
      >
        <Minus className="size-4" />
      </motion.button>
    </div>
  );
}

function CheckRow({ h, onEdit }: { h: HabitDTO; onEdit: (h: HabitDTO) => void }) {
  const score = useScoreHabit();
  const done = h.doneToday;
  const [ring, setRing] = useState(0);
  const dim = h.type === "daily" && !h.dueToday;

  const toggle = (el: HTMLElement) => {
    if (dim) return;
    if (!done) {
      sfx().check();
      setRing((r) => r + 1);
    } else sfx().uncheck();
    score.mutate({ id: h.id, direction: done ? "down" : "up", origin: originOf(el) });
  };

  const items = h.checklist;
  const doneItems = items.filter((c) => c.done).length;
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("rounded-lg", open && "bg-surface-2/40")}>
    <div className={cn("group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2/60", dim && "opacity-45")}>
      <button onClick={(e) => toggle(e.currentTarget)} className="relative flex size-5 shrink-0 items-center justify-center" disabled={dim}>
        <AnimatePresence>
          {ring > 0 && (
            <motion.span
              key={ring}
              className="absolute inset-0 rounded-md border-2 border-ok"
              initial={{ scale: 1, opacity: 0.9 }}
              animate={{ scale: 2.1, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
            />
          )}
        </AnimatePresence>
        <motion.span
          animate={done ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
          className={cn(
            "flex size-5 items-center justify-center rounded-md border-[1.5px] transition-colors",
            done ? "border-ok bg-ok text-bg" : "border-[#3a3d47] hover:border-ok/70",
          )}
        >
          <AnimatePresence>
            {done && (
              <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 18 }}>
                <Check className="size-3.5" strokeWidth={3} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
      </button>
      <button onClick={() => onEdit(h)} className="min-w-0 flex-1 text-left">
        <div className={cn("truncate text-[13px] transition-colors", done ? "text-muted line-through decoration-faint" : "text-fg")}>{h.title}</div>
        <div className="flex items-center gap-2 text-2xs text-faint">
          <Pips d={h.difficulty} />
          {h.notes && <span className="truncate">{h.notes}</span>}
          {dim && <span>Not due today</span>}
          {h.type === "daily" && h.repeatDays !== 127 && !dim && (
            <span className="font-mono">{WEEKDAYS.filter((_, i) => h.repeatDays & (1 << i)).length}×/wk</span>
          )}
          {h.issue && (
            <span className="flex items-center gap-1 font-mono text-fg-2/80" title={`Linked to ${h.issue.identifier} · ${h.issue.title}`}>
              <Link2 className="size-2.5" />
              {h.issue.identifier}
            </span>
          )}
          {h.customReward && (
            <span className="flex min-w-0 items-center gap-1 text-gold/90" title={`Reward: ${h.customReward} (instead of gold)`}>
              <Gift className="size-2.5 shrink-0" />
              <span className="truncate">{h.customReward}</span>
            </span>
          )}
        </div>
      </button>
      <button
        onClick={() => {
          sfx().click();
          setOpen((o) => !o);
        }}
        title={items.length ? "Subtasks" : "Add subtasks"}
        className={cn(
          "flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 font-mono text-2xs transition-colors",
          items.length
            ? doneItems === items.length
              ? "text-ok hover:bg-ok/10"
              : "text-muted hover:bg-surface-3"
            : "text-faint opacity-0 hover:bg-surface-3 group-hover:opacity-100",
          open && "bg-surface-3 opacity-100",
        )}
      >
        <ListChecks className="size-3.5" />
        {items.length > 0 && `${doneItems}/${items.length}`}
      </button>
      {h.type === "daily" && (
        <span
          title={`Streak ${h.streak} · best ${h.bestStreak}`}
          className={cn(
            "flex items-center gap-1 font-mono text-xs tabular",
            h.streak > 0 ? "text-flame" : "text-faint",
            !done && h.dueToday && h.streak > 0 && "animate-flicker",
          )}
        >
          <Flame className={cn("size-3.5", done && h.streak > 0 && "fill-flame/30")} />
          {h.streak}
        </span>
      )}
    </div>
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
          className="overflow-hidden"
        >
          <Checklist h={h} />
        </motion.div>
      )}
    </AnimatePresence>
    </div>
  );
}

function newItemId() {
  return Math.random().toString(36).slice(2, 10);
}

/** Inline subtasks. Ticking one plays a pop; each finished subtask adds 10% to the task's reward. */
function Checklist({ h }: { h: HabitDTO }) {
  const { update } = useHabitMutations();
  const [text, setText] = useState("");
  const save = (checklist: ChecklistItem[]) => update.mutate({ id: h.id, patch: { checklist } });
  const add = () => {
    const t = text.trim();
    if (!t) return;
    sfx().pop();
    save([...h.checklist, { id: newItemId(), text: t, done: false }]);
    setText("");
  };
  return (
    <div className="pb-2 pl-10 pr-2">
      {h.checklist.map((c) => (
        <div key={c.id} className="group/item flex items-center gap-2 py-0.5">
          <button
            onClick={() => {
              if (c.done) sfx().uncheck();
              else sfx().pop();
              save(h.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)));
            }}
            className={cn(
              "flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
              c.done ? "border-ok bg-ok text-bg" : "border-[#3a3d47] hover:border-ok/70",
            )}
          >
            {c.done && <Check className="size-2.5" strokeWidth={3.5} />}
          </button>
          <span className={cn("min-w-0 flex-1 truncate text-xs", c.done ? "text-faint line-through" : "text-fg-2")}>{c.text}</span>
          <button
            onClick={() => save(h.checklist.filter((x) => x.id !== c.id))}
            className="rounded p-0.5 text-faint opacity-0 hover:text-hp group-hover/item:opacity-100"
            title="Remove subtask"
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
      <input
        autoFocus={h.checklist.length === 0}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") add();
        }}
        placeholder="Add a subtask + Enter"
        className="mt-1 h-6 w-full bg-transparent text-xs text-fg outline-none placeholder:text-faint"
      />
      {h.type === "daily" && h.checklist.length > 0 && <div className="text-2xs text-faint">Subtasks reset every day.</div>}
    </div>
  );
}

function EditHabit({ habit, onClose }: { habit: HabitDTO | null; onClose: () => void }) {
  const { update, remove } = useHabitMutations();
  const [draft, setDraft] = useState<HabitDTO | null>(null);
  const h = draft && habit && draft.id === habit.id ? draft : habit;
  if (habit && (!draft || draft.id !== habit.id)) setDraft(habit);

  const save = () => {
    if (!h) return;
    update.mutate({
      id: h.id,
      patch: {
        title: h.title,
        notes: h.notes,
        difficulty: h.difficulty,
        up: h.up,
        down: h.down,
        repeatDays: h.repeatDays,
        ...(h.type !== "habit" ? { customReward: h.customReward } : {}),
        ...(h.type === "todo" ? { issueId: h.issueId } : {}),
      },
    });
    onClose();
  };
  const set = (p: Partial<HabitDTO>) => setDraft((d) => (d ? { ...d, ...p } : d));

  return (
    <Dialog open={!!habit} onClose={onClose} className="max-w-md">
      {h && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className="space-y-4 p-5"
        >
          <div className="text-2xs font-medium uppercase tracking-wider text-faint">Edit {h.type === "todo" ? "to-do" : h.type}</div>
          <input
            autoFocus
            value={h.title}
            onChange={(e) => set({ title: e.target.value })}
            className="w-full bg-transparent text-[16px] font-medium text-fg outline-none"
          />
          <textarea
            value={h.notes}
            onChange={(e) => set({ notes: e.target.value })}
            placeholder="Notes"
            rows={2}
            className="w-full resize-none rounded-md border border-line bg-bg/50 px-3 py-2 text-[13px] text-fg-2 outline-none placeholder:text-faint"
          />
          <div>
            <div className="mb-1.5 text-xs text-muted">Difficulty</div>
            <div className="grid grid-cols-4 gap-1">
              {DIFFICULTIES.map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => set({ difficulty: d })}
                  className={cn(
                    "rounded-md border px-2 py-1.5 text-xs",
                    h.difficulty === d ? "border-accent/50 bg-accent/10 text-fg" : "border-line text-muted hover:text-fg-2",
                  )}
                >
                  {DIFFICULTY_META[d].label}
                </button>
              ))}
            </div>
          </div>
          {h.type === "habit" && (
            <div className="flex gap-2">
              {(["up", "down"] as const).map((k) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => set({ [k]: !h[k] })}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-md border py-1.5 text-xs",
                    h[k] ? (k === "up" ? "border-ok/40 bg-ok/10 text-ok" : "border-hp/40 bg-hp/10 text-hp") : "border-line text-muted",
                  )}
                >
                  {k === "up" ? <Plus className="size-3.5" /> : <Minus className="size-3.5" />}
                  {k === "up" ? "Positive" : "Negative"}
                </button>
              ))}
            </div>
          )}
          {h.type === "daily" && (
            <div>
              <div className="mb-1.5 text-xs text-muted">Repeats on</div>
              <div className="flex gap-1">
                {WEEKDAYS.map((d, i) => {
                  const on = (h.repeatDays & (1 << i)) !== 0;
                  return (
                    <button
                      type="button"
                      key={i}
                      onClick={() => {
                        const next = h.repeatDays ^ (1 << i);
                        if (next) set({ repeatDays: next });
                      }}
                      className={cn(
                        "size-8 rounded-md border text-xs",
                        on ? "border-accent/50 bg-accent/15 text-fg" : "border-line text-faint",
                      )}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {h.type !== "habit" && (
            <div>
              <div className="mb-1.5 text-xs text-muted">Reward for finishing</div>
              <RewardInput value={h.customReward} onSave={(customReward) => set({ customReward })} />
              <div className="mt-1 text-2xs text-faint">
                {h.customReward ? "You'll unlock this instead of gold (XP still counts)." : "Optional — choose a real treat instead of gold."}
              </div>
            </div>
          )}
          {h.type === "todo" && <IssueLink value={h.issueId} onChange={(issueId) => set({ issueId })} />}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                remove.mutate(h.id);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted hover:bg-hp/10 hover:text-hp"
            >
              <Trash className="size-3.5" /> Delete
            </button>
            <button type="button" onClick={onClose} className="ml-auto h-7 rounded-md px-3 text-xs text-muted hover:text-fg">
              Cancel
            </button>
            <button type="submit" className="h-7 rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-[#6b77e0]">
              Save
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** Link a to-do to an issue: checking one off completes the other. */
function IssueLink({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const { data: issues = [] } = useIssues();
  const current = issues.find((i) => i.id === value);
  const sorted = [...issues].sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || b.updatedAt - a.updatedAt);
  return (
    <div>
      <div className="mb-1.5 text-xs text-muted">Linked issue</div>
      <div className="flex items-center gap-2">
        <Menu
          filter
          placeholder="Find an issue…"
          width={320}
          items={[
            { key: 0, label: "No linked issue", search: "none" },
            ...sorted.slice(0, 200).map((i) => ({
              key: i.id,
              label: (
                <span className="flex min-w-0 items-center gap-2">
                  <StatusIcon status={i.status} size={12} />
                  <span className="font-mono text-2xs text-faint">{i.identifier}</span>
                  <span className="truncate">{i.title}</span>
                </span>
              ),
              search: `${i.identifier} ${i.title}`,
              selected: i.id === value,
            })),
          ]}
          onSelect={(k) => onChange(k ? Number(k) : null)}
          trigger={(t) => (
            <button
              type="button"
              {...t}
              className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-bg/50 px-2.5 text-left text-xs hover:border-[#33364a]"
            >
              {current ? (
                <>
                  <StatusIcon status={current.status} size={12} />
                  <span className="font-mono text-2xs text-faint">{current.identifier}</span>
                  <span className="truncate text-fg-2">{current.title}</span>
                </>
              ) : (
                <span className="text-faint">Pick an issue to keep in sync…</span>
              )}
            </button>
          )}
        />
        {current && (
          <Link href={`/issue/${current.identifier}`} className="text-2xs text-accent-2 hover:underline">
            Open
          </Link>
        )}
      </div>
      <div className="mt-1 text-2xs text-faint">Checking this to-do moves the issue to Done (its XP and gold apply), and the other way round.</div>
    </div>
  );
}
