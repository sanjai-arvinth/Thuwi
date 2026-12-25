"use client";

import { LevelUpOverlay } from "../game/LevelUpOverlay";
import { Onboarding } from "../game/Onboarding";
import { RankUpOverlay, RankWatcher } from "../game/RankUp";
import { Toasts } from "../game/Toasts";
import { CreateIssueDialog } from "../issues/CreateIssueDialog";
import { TimerController } from "../timer/TimerPill";
import { CommandPalette } from "./CommandPalette";
import { GlobalHotkeys } from "./GlobalHotkeys";
import { MobileTabBar } from "./MobileTabBar";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col bg-surface/40">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</main>
        <MobileTabBar />
      </div>
      <CommandPalette />
      <CreateIssueDialog />
      <ShortcutsDialog />
      <Toasts />
      <LevelUpOverlay />
      <RankUpOverlay />
      <RankWatcher />
      <Onboarding />
      <GlobalHotkeys />
      <TimerController />
    </div>
  );
}
