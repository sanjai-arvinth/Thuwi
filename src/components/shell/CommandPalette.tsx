"use client";

import { Command } from "cmdk";
import {
  ArrowRight,
  Brain,
  CircleCheck,
  Columns3,
  House,
  Layers,
  LayoutList,
  PanelLeft,
  Pause,
  Play,
  Plus,
  Repeat,
  Settings,
  ShoppingBag,
  Square,
  Timer,
  Trash,
  Volume2,
  VolumeX,
  Keyboard,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useHabits, useIssues, useProjects, useReviewMutations, useScoreHabit, useSettings, useUpdateIssue } from "@/hooks/data";
import { useTimerControls } from "@/hooks/timer";
import { PRIORITIES, PRIORITY_META, STATUSES, STATUS_META } from "@/lib/constants";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";
import { PriorityIcon, StatusIcon } from "../issues/icons";
import { Dialog } from "../ui/Dialog";
import { Kbd } from "../ui/Kbd";

function Item({
  onSelect,
  icon,
  children,
  shortcut,
  value,
  keywords,
}: {
  onSelect: () => void;
  icon?: React.ReactNode;
  children: React.ReactNode;
  shortcut?: string;
  value?: string;
  keywords?: string[];
}) {
  return (
    <Command.Item
      value={value}
      keywords={keywords}
      onSelect={onSelect}
      className="mx-1.5 flex h-9 cursor-pointer items-center gap-3 rounded-md px-2.5 text-[13px] text-fg-2"
    >
      <span className="flex w-4 justify-center text-muted">{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <span className="flex gap-1">
          {shortcut.split(" ").map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </span>
      )}
    </Command.Item>
  );
}

export function useMuted() {
  return useSyncExternalStore(
    (cb) => sfx().subscribe(cb),
    () => sfx().muted,
    () => false,
  );
}

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const page = useUI((s) => s.palettePage);
  const close = useUI((s) => s.closePalette);
  const openPalette = useUI((s) => s.openPalette);
  const openCreate = useUI((s) => s.openCreate);
  const selectedId = useUI((s) => s.selectedIssueId);
  const toggleSidebar = useUI((s) => s.toggleSidebar);
  const setView = useUI((s) => s.setView);
  const views = useUI((s) => s.views);
  const setShortcuts = useUI((s) => s.setShortcuts);
  const router = useRouter();
  const path = usePathname();
  const { data: projects } = useProjects();
  const { data: issues } = useIssues();
  const { data: habits } = useHabits();
  const { data: settings } = useSettings();
  const update = useUpdateIssue();
  const score = useScoreHabit();
  const reviews = useReviewMutations();
  const timer = useTimerControls();
  const muted = useMuted();
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) setSearch("");
  }, [open, page]);

  const selected = issues?.find((i) => i.id === selectedId);
  const projectFromPath = projects?.find((p) => path.startsWith(`/projects/${p.slug}`));
  const viewScope = projectFromPath ? projectFromPath.slug : path.startsWith("/issues") ? "all" : null;
  const run = (fn: () => void) => {
    fn();
    close();
  };
  const go = (href: string) => run(() => router.push(href));

  const focusPresets = [
    { focusMin: settings?.pomodoroFocusMin ?? 25, breakMin: settings?.pomodoroBreakMin ?? 5 },
    { focusMin: 50, breakMin: 10 },
  ].filter((p, i, a) => a.findIndex((x) => x.focusMin === p.focusMin && x.breakMin === p.breakMin) === i);

  const timerTarget = selected ? { issueId: selected.id } : projectFromPath ? { projectId: projectFromPath.id } : null;
  const targetName = selected ? selected.identifier : projectFromPath?.name;

  return (
    <Dialog open={open} onClose={close} top className="max-w-[620px]">
      <Command
        loop
        className="flex flex-col"
        onKeyDown={(e) => {
          if (e.key === "Backspace" && !search && page !== "root") {
            e.preventDefault();
            openPalette("root");
          }
          // Number keys pick a status directly, Linear-style.
          if (page === "status" && selected && !search && /^[1-5]$/.test(e.key)) {
            e.preventDefault();
            const s = STATUSES[Number(e.key) - 1];
            if (s === "done") sfx().swoosh();
            else sfx().click();
            update.mutate({ id: selected.id, patch: { status: s } });
            close();
          }
        }}
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          {page !== "root" && selected && (
            <span className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-2xs text-muted">{selected.identifier}</span>
          )}
          <Command.Input
            autoFocus
            value={search}
            onValueChange={setSearch}
            placeholder={
              page === "status"
                ? "Change status…"
                : page === "priority"
                  ? "Set priority…"
                  : page === "timer"
                    ? "Start a timer…"
                    : "Type a command or search issues…"
            }
            className="h-12 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-faint"
          />
        </div>
        <Command.List className="max-h-[min(420px,60vh)] overflow-y-auto py-1.5">
          <Command.Empty className="px-4 py-6 text-center text-muted">No results</Command.Empty>

          {page === "status" && selected && (
            <Command.Group>
              {STATUSES.map((s, i) => (
                <Item
                  key={s}
                  icon={<StatusIcon status={s} />}
                  shortcut={String(i + 1)}
                  onSelect={() =>
                    run(() => {
                      if (s === "done") sfx().swoosh();
                      else sfx().click();
                      update.mutate({ id: selected.id, patch: { status: s } });
                    })
                  }
                >
                  {STATUS_META[s].label}
                  {selected.status === s && <span className="ml-2 text-faint">· current</span>}
                </Item>
              ))}
            </Command.Group>
          )}

          {page === "priority" && selected && (
            <Command.Group>
              {PRIORITIES.map((p) => (
                <Item
                  key={p}
                  icon={<PriorityIcon priority={p} />}
                  onSelect={() =>
                    run(() => {
                      sfx().click();
                      update.mutate({ id: selected.id, patch: { priority: p } });
                    })
                  }
                >
                  {PRIORITY_META[p].label}
                </Item>
              ))}
            </Command.Group>
          )}

          {page === "timer" && timerTarget && (
            <Command.Group heading={`Timer for ${targetName}`}>
              <Item icon={<Timer className="size-4" />} onSelect={() => run(() => timer.start(timerTarget, "stopwatch"))}>
                Stopwatch
              </Item>
              {focusPresets.map((p) => (
                <Item
                  key={p.focusMin}
                  icon={<Timer className="size-4" />}
                  onSelect={() => run(() => timer.start(timerTarget, "pomodoro", p))}
                >
                  Pomodoro {p.focusMin}/{p.breakMin}
                </Item>
              ))}
            </Command.Group>
          )}

          {page === "root" && (
            <>
              <Command.Group heading="Actions">
                <Item icon={<Plus className="size-4" />} shortcut="C" onSelect={() => openCreate({ projectId: projectFromPath?.id })}>
                  Create new issue
                </Item>
                <Item icon={<Brain className="size-4" />} keywords={["spaced repetition", "revise", "revision", "flashcards"]} shortcut="G R" onSelect={() => go("/reviews")}>
                  Start review session
                </Item>
                {timer.timer && (
                  <>
                    <Item
                      icon={timer.timer.segmentStartedAt ? <Pause className="size-4" /> : <Play className="size-4" />}
                      shortcut="Space"
                      onSelect={() => run(() => (timer.timer!.segmentStartedAt ? timer.pause() : timer.resume()))}
                    >
                      {timer.timer.segmentStartedAt ? "Pause timer" : "Resume timer"}
                    </Item>
                    <Item icon={<Square className="size-3.5" />} onSelect={() => run(timer.stop)}>
                      Stop timer & log time
                    </Item>
                    <Item icon={<Trash className="size-4" />} onSelect={() => run(timer.discard)}>
                      Discard timer (don&apos;t log)
                    </Item>
                  </>
                )}
                {timerTarget && (
                  <>
                    <Item icon={<Play className="size-4" />} onSelect={() => run(() => timer.start(timerTarget, "stopwatch"))}>
                      Start stopwatch on {targetName}
                    </Item>
                    {focusPresets.map((p) => (
                      <Item
                        key={p.focusMin}
                        icon={<Timer className="size-4" />}
                        keywords={["pomodoro", "focus"]}
                        onSelect={() => run(() => timer.start(timerTarget, "pomodoro", p))}
                      >
                        Start {p.focusMin}/{p.breakMin} pomodoro on {targetName}
                      </Item>
                    ))}
                  </>
                )}
              </Command.Group>

              {selected && (
                <Command.Group heading={`${selected.identifier} · ${selected.title}`}>
                  <Item icon={<StatusIcon status={selected.status} />} shortcut="S" onSelect={() => openPalette("status")}>
                    Change status…
                  </Item>
                  <Item icon={<PriorityIcon priority={selected.priority} />} shortcut="P" onSelect={() => openPalette("priority")}>
                    Set priority…
                  </Item>
                  {selected.status !== "done" && (
                    <Item
                      icon={<CircleCheck className="size-4" />}
                      onSelect={() =>
                        run(() => {
                          sfx().swoosh();
                          update.mutate({ id: selected.id, patch: { status: "done" } });
                        })
                      }
                    >
                      Mark as done
                    </Item>
                  )}
                  {timer.timer && !timer.timer.issueIds.includes(selected.id) && (
                    <Item icon={<Plus className="size-4" />} keywords={["timer", "session"]} onSelect={() => run(() => timer.setIssues([...timer.timer!.issueIds, selected.id]))}>
                      Add to the running timer (share the time)
                    </Item>
                  )}
                  {selected.review ? (
                    <Item icon={<Brain className="size-4" />} keywords={["spaced repetition", "revise"]} onSelect={() => go(`/reviews?issue=${selected.id}`)}>
                      Review now
                    </Item>
                  ) : (
                    <Item
                      icon={<Brain className="size-4" />}
                      keywords={["spaced repetition", "revise", "revision"]}
                      onSelect={() =>
                        run(() => {
                          sfx().pop();
                          reviews.add.mutate({ issueId: selected.id });
                        })
                      }
                    >
                      Add to spaced repetition
                    </Item>
                  )}
                  <Item icon={<Plus className="size-4" />} keywords={["child", "subtask"]} onSelect={() => openCreate({ projectId: selected.projectId, parentId: selected.parentId ?? selected.id })}>
                    Create sub-issue
                  </Item>
                  <Item icon={<ArrowRight className="size-4" />} shortcut="Enter" onSelect={() => go(`/issue/${selected.identifier}`)}>
                    Open issue
                  </Item>
                </Command.Group>
              )}

              {habits && habits.some((h) => h.type === "daily" && h.dueToday && !h.doneToday) && (
                <Command.Group heading="Dailies">
                  {habits
                    .filter((h) => h.type === "daily" && h.dueToday && !h.doneToday)
                    .map((h) => (
                      <Item
                        key={h.id}
                        value={`daily ${h.title}`}
                        icon={<CircleCheck className="size-4" />}
                        onSelect={() =>
                          run(() => {
                            sfx().check();
                            score.mutate({ id: h.id, direction: "up" });
                          })
                        }
                      >
                        Check off: {h.title}
                      </Item>
                    ))}
                </Command.Group>
              )}

              <Command.Group heading="Navigate">
                <Item icon={<House className="size-4" />} shortcut="G D" onSelect={() => go("/")}>
                  Dashboard
                </Item>
                <Item icon={<Layers className="size-4" />} shortcut="G I" onSelect={() => go("/issues")}>
                  All issues
                </Item>
                <Item icon={<Brain className="size-4" />} shortcut="G R" onSelect={() => go("/reviews")}>
                  Reviews
                </Item>
                <Item icon={<Repeat className="size-4" />} shortcut="G H" onSelect={() => go("/habits")}>
                  Habits & Dailies
                </Item>
                <Item icon={<ShoppingBag className="size-4" />} shortcut="G S" onSelect={() => go("/shop")}>
                  Rewards shop
                </Item>
                <Item icon={<Settings className="size-4" />} onSelect={() => go("/settings")}>
                  Settings
                </Item>
                {projects
                  ?.filter((p) => !p.archived)
                  .map((p) => (
                    <Item
                      key={p.id}
                      value={`project ${p.name}`}
                      icon={<span style={{ color: p.color }}>{p.icon}</span>}
                      onSelect={() => go(`/projects/${p.slug}`)}
                    >
                      {p.name}
                    </Item>
                  ))}
              </Command.Group>

              <Command.Group heading="Preferences">
                {viewScope && (
                  <Item
                    icon={(views[viewScope] ?? "list") === "list" ? <Columns3 className="size-4" /> : <LayoutList className="size-4" />}
                    shortcut="B"
                    onSelect={() => run(() => setView(viewScope, (views[viewScope] ?? "list") === "list" ? "board" : "list"))}
                  >
                    Switch to {(views[viewScope] ?? "list") === "list" ? "board" : "list"} view
                  </Item>
                )}
                <Item icon={<PanelLeft className="size-4" />} shortcut="[" onSelect={() => run(toggleSidebar)}>
                  Toggle sidebar
                </Item>
                <Item
                  icon={muted ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
                  shortcut="M"
                  onSelect={() => run(() => sfx().toggleMute())}
                >
                  {muted ? "Unmute sounds" : "Mute sounds"}
                </Item>
                <Item icon={<Keyboard className="size-4" />} shortcut="?" onSelect={() => run(() => setShortcuts(true))}>
                  Keyboard shortcuts
                </Item>
              </Command.Group>

              {search.length > 0 && issues && (
                <Command.Group heading="Issues">
                  {issues.slice(0, 400).map((i) => (
                    <Item
                      key={i.id}
                      value={`${i.identifier} ${i.title}`}
                      icon={<StatusIcon status={i.status} />}
                      onSelect={() => go(`/issue/${i.identifier}`)}
                    >
                      <span className="mr-2 font-mono text-2xs text-faint">{i.identifier}</span>
                      {i.title}
                    </Item>
                  ))}
                </Command.Group>
              )}
            </>
          )}
        </Command.List>
        <div className="flex items-center gap-3 border-t border-line px-4 py-2 text-2xs text-faint [@media(hover:none)]:hidden">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> select
          </span>
          {page !== "root" && (
            <span className="flex items-center gap-1">
              <Kbd>⌫</Kbd> back
            </span>
          )}
          <span className="ml-auto flex items-center gap-1">
            <Kbd>Esc</Kbd> close
          </span>
        </div>
      </Command>
    </Dialog>
  );
}
