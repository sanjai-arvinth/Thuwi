"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useProjects } from "@/hooks/data";
import { useTimerControls } from "@/hooks/timer";
import { isTypingTarget } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";

/** App-wide keyboard layer. List-specific keys (J/K/Enter/B) live in IssuesView. */
export function GlobalHotkeys() {
  const router = useRouter();
  const path = usePathname();
  const { data: projects } = useProjects();
  const timer = useTimerControls();
  const gPressed = useRef(0);
  const ref = useRef({ timer, projects, path });
  ref.current = { timer, projects, path };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (ui.paletteOpen) ui.closePalette();
        else ui.openPalette();
        return;
      }
      if (ui.paletteOpen || ui.createOpen || ui.shortcutsOpen) return;
      if (mod || e.altKey || isTypingTarget(e.target)) return;
      if (document.querySelector("[data-menu-panel]")) return;

      const { timer, projects, path } = ref.current;
      const project = projects?.find((p) => path.startsWith(`/projects/${p.slug}`));
      const k = e.key.toLowerCase();

      // "G then X" navigation
      if (Date.now() - gPressed.current < 900) {
        gPressed.current = 0;
        const dest: Record<string, string> = { d: "/", i: "/issues", r: "/reviews", h: "/habits", s: "/shop", ",": "/settings" };
        if (dest[k]) {
          e.preventDefault();
          router.push(dest[k]);
        }
        return;
      }
      if (k === "g") {
        gPressed.current = Date.now();
        return;
      }

      switch (true) {
        case k === "c":
          e.preventDefault();
          ui.openCreate({ projectId: project?.id });
          break;
        case e.key === " ": {
          e.preventDefault();
          const sel = ui.selectedIssueId;
          if (sel) timer.toggle({ issueId: sel });
          else if (timer.timer) timer.toggle();
          else if (project) timer.toggle({ projectId: project.id });
          break;
        }
        case k === "s" && !!ui.selectedIssueId:
          e.preventDefault();
          ui.openPalette("status");
          break;
        case k === "p" && !!ui.selectedIssueId:
          e.preventDefault();
          ui.openPalette("priority");
          break;
        case k === "t" && (!!ui.selectedIssueId || !!project):
          e.preventDefault();
          ui.openPalette("timer");
          break;
        case e.key === "[":
          ui.toggleSidebar();
          break;
        case k === "m":
          sfx().toggleMute();
          break;
        case e.key === "?":
          ui.setShortcuts(true);
          break;
        case e.key === "Escape":
          ui.select(null);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  // Selection doesn't survive navigation.
  useEffect(() => {
    if (!path.startsWith("/issue/")) useUI.getState().select(null);
  }, [path]);

  return null;
}
