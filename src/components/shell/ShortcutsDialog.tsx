"use client";

import { useUI } from "@/stores/ui";
import { Dialog } from "../ui/Dialog";
import { Kbd } from "../ui/Kbd";

const GROUPS: [string, [string, string][]][] = [
  [
    "General",
    [
      ["Ctrl K", "Command menu"],
      ["C", "Create issue"],
      ["[", "Toggle sidebar"],
      ["M", "Mute / unmute sounds"],
      ["?", "This cheat sheet"],
    ],
  ],
  [
    "Navigation",
    [
      ["G D", "Dashboard"],
      ["G I", "All issues"],
      ["G R", "Reviews (spaced repetition)"],
      ["G H", "Habits & dailies"],
      ["G S", "Rewards shop"],
    ],
  ],
  [
    "Issues (hover or J/K to select)",
    [
      ["J K", "Move selection"],
      ["Enter", "Open issue"],
      ["S", "Change status"],
      ["P", "Set priority"],
      ["B", "Toggle list / board"],
    ],
  ],
  [
    "Review session",
    [
      ["Space", "Show your notes"],
      ["1 2 3 4", "Again · Hard · Good · Easy"],
    ],
  ],
  [
    "Timer",
    [
      ["Space", "Start / pause on selected issue"],
      ["T", "Pick timer mode (stopwatch, pomodoro)"],
    ],
  ],
];

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcutsOpen);
  const set = useUI((s) => s.setShortcuts);
  return (
    <Dialog open={open} onClose={() => set(false)} className="max-w-2xl">
      <div className="border-b border-line px-5 py-3.5 text-[14px] font-medium text-fg">Keyboard shortcuts</div>
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
        {GROUPS.map(([title, rows]) => (
          <div key={title}>
            <div className="mb-2 text-2xs font-medium uppercase tracking-wider text-faint">{title}</div>
            <div className="flex flex-col gap-1.5">
              {rows.map(([keys, label]) => (
                <div key={label} className="flex items-center justify-between text-[13px] text-fg-2">
                  <span>{label}</span>
                  <span className="flex gap-1">
                    {keys.split(" ").map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
