"use client";

import { create } from "zustand";

export type ToastTone = "xp" | "crit" | "gold" | "hp" | "heal" | "streak" | "neutral" | "error" | "level";

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  detail?: string;
}

export interface Floater {
  id: number;
  text: string;
  tone: "xp" | "gold" | "hp" | "heal";
}

interface FxState {
  toasts: Toast[];
  floaters: Floater[];
  levelUp: number | null;
  /** Daily rank climb being celebrated (rank indices). */
  rankUp: { from: number; to: number; focusSec: number } | null;
  /** Bumped on each reward so HUD elements can pulse. */
  pulse: { xp: number; gold: number; hp: number; streak: number };
  toast: (t: Omit<Toast, "id">, ms?: number) => void;
  dismiss: (id: number) => void;
  float: (f: Omit<Floater, "id">) => void;
  showLevelUp: (level: number | null) => void;
  showRankUp: (r: FxState["rankUp"]) => void;
  bump: (k: keyof FxState["pulse"]) => void;
}

let seq = 1;

export const useFx = create<FxState>()((set, get) => ({
  toasts: [],
  floaters: [],
  levelUp: null,
  rankUp: null,
  pulse: { xp: 0, gold: 0, hp: 0, streak: 0 },
  toast: (t, ms = 2800) => {
    const id = seq++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => get().dismiss(id), ms);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  float: (f) => {
    const id = seq++;
    set((s) => ({ floaters: [...s.floaters, { ...f, id }] }));
    setTimeout(() => set((s) => ({ floaters: s.floaters.filter((x) => x.id !== id) })), 1400);
  },
  showLevelUp: (level) => set({ levelUp: level }),
  showRankUp: (rankUp) => set({ rankUp }),
  bump: (k) => set((s) => ({ pulse: { ...s.pulse, [k]: s.pulse[k] + 1 } })),
}));
