"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Priority, Status } from "@/lib/constants";

export type ViewMode = "list" | "board";

interface CreateDefaults {
  projectId?: number;
  moduleId?: number | null;
  parentId?: number | null;
  status?: Status;
  priority?: Priority;
}

interface UIState {
  sidebarCollapsed: boolean;
  views: Record<string, ViewMode>;
  paletteOpen: boolean;
  palettePage: "root" | "status" | "priority" | "timer" | "focus";
  createOpen: boolean;
  createDefaults: CreateDefaults;
  /** Issue under the cursor / keyboard focus — target for Space & palette actions. */
  selectedIssueId: number | null;
  /** Ordered issue ids currently rendered (for J/K navigation). */
  visibleIssueIds: number[];
  shortcutsOpen: boolean;
  /** Phone layout: the slide-out navigation drawer. */
  mobileNavOpen: boolean;

  toggleSidebar: () => void;
  setView: (scope: string, v: ViewMode) => void;
  openPalette: (page?: UIState["palettePage"]) => void;
  closePalette: () => void;
  openCreate: (d?: CreateDefaults) => void;
  closeCreate: () => void;
  select: (id: number | null) => void;
  setVisible: (ids: number[]) => void;
  setShortcuts: (v: boolean) => void;
  setMobileNav: (v: boolean) => void;
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      views: {},
      paletteOpen: false,
      palettePage: "root",
      createOpen: false,
      createDefaults: {},
      selectedIssueId: null,
      visibleIssueIds: [],
      shortcutsOpen: false,
      mobileNavOpen: false,

      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setView: (scope, v) => set((s) => ({ views: { ...s.views, [scope]: v } })),
      openPalette: (page = "root") => set({ paletteOpen: true, palettePage: page }),
      closePalette: () => set({ paletteOpen: false, palettePage: "root" }),
      openCreate: (d = {}) => set({ createOpen: true, createDefaults: d, paletteOpen: false }),
      closeCreate: () => set({ createOpen: false }),
      select: (id) => set({ selectedIssueId: id }),
      setVisible: (ids) => set({ visibleIssueIds: ids }),
      setShortcuts: (v) => set({ shortcutsOpen: v }),
      setMobileNav: (v) => set({ mobileNavOpen: v }),
    }),
    {
      name: "thuwi:ui",
      partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, views: s.views }),
    },
  ),
);
