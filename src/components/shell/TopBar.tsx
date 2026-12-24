"use client";

import { Command, Volume2, VolumeX } from "lucide-react";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";
import { Hud } from "../game/Hud";
import { TimerPill } from "../timer/TimerPill";
import { Kbd } from "../ui/Kbd";
import { useMuted } from "./CommandPalette";

export function TopBar() {
  const openPalette = useUI((s) => s.openPalette);
  const muted = useMuted();
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line-soft px-4">
      <TimerPill />
      <div className="flex-1" />
      <Hud />
      <div className="mx-1 h-4 w-px bg-line" />
      <button
        onClick={() => sfx().toggleMute()}
        title={muted ? "Unmute sounds (M)" : "Mute sounds (M)"}
        className="flex size-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>
      <button
        onClick={() => openPalette()}
        className="flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-xs text-muted hover:text-fg"
      >
        <Command className="size-3.5" />
        <Kbd className="border-none bg-transparent px-0">Ctrl K</Kbd>
      </button>
    </header>
  );
}
