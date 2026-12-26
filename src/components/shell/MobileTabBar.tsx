"use client";

import { motion } from "motion/react";
import { Brain, House, Layers, Plus, Repeat } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useHabits, usePlayer, useProjects } from "@/hooks/data";
import { cn } from "@/lib/utils";
import { useUI } from "@/stores/ui";

function Tab({ href, icon: Icon, label, badge, badgeTone = "bg-flame" }: { href: string; icon: React.ElementType; label: string; badge?: number; badgeTone?: string }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
        active ? "text-fg" : "text-faint",
      )}
    >
      {active && (
        <motion.span
          layoutId="tab-active"
          className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      <span className="relative">
        <Icon className={cn("size-5", active && "text-accent-2")} />
        {!!badge && (
          <span className={cn("absolute -right-2.5 -top-1.5 min-w-4 rounded-full px-1 text-center font-mono text-[9px] leading-4 text-white", badgeTone)}>
            {badge}
          </span>
        )}
      </span>
      {label}
    </Link>
  );
}

/** Phone navigation: the four main places plus a big "new issue" button, within thumb reach (the shop is in the menu). */
export function MobileTabBar() {
  const openCreate = useUI((s) => s.openCreate);
  const { data: habits } = useHabits();
  const { data: projects } = useProjects();
  const { data: player } = usePlayer();
  const path = usePathname();
  const dailiesLeft = habits?.filter((h) => h.type === "daily" && h.dueToday && !h.doneToday).length ?? 0;
  const currentProject = projects?.find((p) => path.startsWith(`/projects/${p.slug}`));

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 border-t border-line-soft bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="flex h-14 w-full items-stretch">
        <Tab href="/" icon={House} label="Home" />
        <Tab href="/issues" icon={Layers} label="Issues" />
        <div className="flex flex-1 items-center justify-center">
          <button
            onClick={() => openCreate({ projectId: currentProject?.id })}
            aria-label="New issue"
            className="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-accent to-xp text-white shadow-lg shadow-accent/40 active:scale-95"
          >
            <Plus className="size-5" strokeWidth={2.5} />
          </button>
        </div>
        <Tab href="/reviews" icon={Brain} label="Review" badge={player?.today.reviewsDue} badgeTone="bg-accent" />
        <Tab href="/habits" icon={Repeat} label="Habits" badge={dailiesLeft} />
      </div>
    </nav>
  );
}
