"use client";

import { Command, Menu, Search, Volume2, VolumeX } from "lucide-react";
import { sfx } from "@/sfx/sound-engine";
import { useTimerControls } from "@/hooks/timer";
import { useUI } from "@/stores/ui";
import { Hud } from "../game/Hud";
import { TimerPill } from "../timer/TimerPill";
import { Kbd } from "../ui/Kbd";
import { useMuted } from "./CommandPalette";

export function TopBar() {
  const openPalette = useUI((s) => s.openPalette);
  const setMobileNav = useUI((s) => s.setMobileNav);
  const muted = useMuted();
  const { timer } = useTimerControls();
  return (
    <header className="shrink-0 border-b border-line-soft pt-[env(safe-area-inset-top)]">
      <div className="flex h-12 items-center gap-1 px-2 md:gap-3 md:px-4">
        <button
          onClick={() => setMobileNav(true)}
          className="flex size-9 items-center justify-center rounded-md text-fg-2 hover:bg-surface-2 hover:text-fg md:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <div className="hidden md:block">
          <TimerPill />
        </div>
        <div className="flex-1" />
        <Hud />
        <div className="mx-1 hidden h-4 w-px bg-line md:block" />
        <button
          onClick={() => sfx().toggleMute()}
          title={muted ? "Unmute sounds (M)" : "Mute sounds (M)"}
          aria-label={muted ? "Unmute sounds" : "Mute sounds"}
          className="flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg md:size-7"
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
        <button
          onClick={() => openPalette()}
          aria-label="Search and commands"
          className="flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg md:hidden"
        >
          <Search className="size-4" />
        </button>
        <button
          onClick={() => openPalette()}
          className="hidden h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-xs text-muted hover:text-fg md:flex"
        >
          <Command className="size-3.5" />
          <Kbd className="border-none bg-transparent px-0">Ctrl K</Kbd>
        </button>
      </div>
      {/* Phone: the running timer gets its own row so it never squeezes the HUD. */}
      {timer && (
        <div className="flex justify-center px-2 pb-2 md:hidden">
          <TimerPill />
        </div>
      )}
    </header>
  );
}
