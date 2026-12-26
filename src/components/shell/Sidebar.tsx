"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Brain, House, Layers, LogOut, PanelLeft, Plus, Repeat, Search, Settings, ShoppingBag, SquarePen, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useHabits, usePlayer, useProjectMutations, useProjects } from "@/hooks/data";
import { PROJECT_COLORS } from "@/lib/constants";
import { cn, formatDuration } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";
import { useUI } from "@/stores/ui";
import { Kbd } from "../ui/Kbd";

function NavItem({
  href,
  icon: Icon,
  label,
  hint,
  collapsed,
  badge,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  hint?: string;
  collapsed: boolean;
  badge?: React.ReactNode;
}) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path.startsWith(href);
  return (
    <Link
      href={href}
      title={collapsed ? `${label}${hint ? ` (${hint})` : ""}` : undefined}
      className={cn(
        "group relative flex h-7 items-center gap-2.5 rounded-md px-2 text-[13px] text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg max-md:h-10 max-md:text-sm",
        active && "bg-surface-2 text-fg",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-md bg-surface-3/60"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      <Icon className="relative size-4 shrink-0 text-muted group-hover:text-fg-2" />
      {!collapsed && (
        <>
          <span className="relative flex-1 truncate">{label}</span>
          {badge}
          {hint && <span className="relative hidden font-mono text-2xs text-faint group-hover:inline">{hint}</span>}
        </>
      )}
    </Link>
  );
}

export function Sidebar() {
  const collapsed = useUI((s) => s.sidebarCollapsed);
  const mobileOpen = useUI((s) => s.mobileNavOpen);
  const setMobileNav = useUI((s) => s.setMobileNav);
  const path = usePathname();

  // The drawer closes whenever you go somewhere.
  useEffect(() => setMobileNav(false), [path, setMobileNav]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileNav(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, setMobileNav]);

  return (
    <>
      {/* Tablet & desktop: the classic sidebar (collapsible). */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 52 : 232 }}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
        className="hidden h-full shrink-0 flex-col border-r border-line-soft bg-bg md:flex"
      >
        <SidebarBody collapsed={collapsed} />
      </motion.aside>

      {/* Phone: a slide-out drawer. */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="scrim"
              className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-[2px] md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNav(false)}
            />
            <motion.aside
              key="drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 42 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={{ left: 0.4, right: 0 }}
              onDragEnd={(_, info) => (info.offset.x < -60 || info.velocity.x < -400) && setMobileNav(false)}
              className="fixed inset-y-0 left-0 z-[61] flex w-[min(84vw,300px)] flex-col border-r border-line-soft bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl shadow-black/60 md:hidden"
            >
              <LayoutGroup id="drawer">
                <SidebarBody collapsed={false} mobile />
              </LayoutGroup>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function SidebarBody({ collapsed, mobile = false }: { collapsed: boolean; mobile?: boolean }) {
  const toggle = useUI((s) => s.toggleSidebar);
  const setMobileNav = useUI((s) => s.setMobileNav);
  const openPalette = useUI((s) => s.openPalette);
  const openCreate = useUI((s) => s.openCreate);
  const { data: projects } = useProjects();
  const { data: habits } = useHabits();
  const { data: player } = usePlayer();
  const { create } = useProjectMutations();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const path = usePathname();
  const router = useRouter();

  const dailiesLeft = habits?.filter((h) => h.type === "daily" && h.dueToday && !h.doneToday).length ?? 0;
  const currentProject = projects?.find((p) => path.startsWith(`/projects/${p.slug}`));

  // Enter submits, and the input's blur (as it unmounts) would submit the same name again.
  const submitted = useRef(false);
  const startAdding = () => {
    submitted.current = false;
    setAdding(true);
  };
  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    const n = name.trim();
    setName("");
    setAdding(false);
    if (!n) return;
    sfx().pop();
    create.mutate(
      { name: n, color: PROJECT_COLORS[(projects?.length ?? 0) % PROJECT_COLORS.length] },
      {
        onSuccess: (res) => router.push(`/projects/${res.data.slug}`),
      },
    );
  };

  return (
    <>
      <div className={cn("flex h-12 shrink-0 items-center gap-2 px-3", collapsed && "justify-center px-0")}>
        {!collapsed && (
          <Link href="/" className="flex flex-1 items-center gap-2">
            <span className="flex size-5 items-center justify-center rounded-md bg-gradient-to-br from-accent to-xp text-[11px] font-bold text-white shadow-[0_0_12px_-2px] shadow-accent/60">
              T
            </span>
            <span className="text-[13px] font-semibold tracking-tight text-fg">Thuwi</span>
          </Link>
        )}
        {mobile ? (
          <button
            onClick={() => setMobileNav(false)}
            className="flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        ) : (
          <button onClick={toggle} className="rounded-md p-1 text-faint hover:bg-surface-2 hover:text-fg-2" title="Toggle sidebar ([)">
            <PanelLeft className="size-4" />
          </button>
        )}
      </div>

      <div className={cn("flex gap-1.5 px-2 pb-2", collapsed && "flex-col items-center")}>
        <button
          onClick={() => openCreate({ projectId: currentProject?.id })}
          title="New issue (C)"
          className={cn(
            "flex h-7 items-center gap-2 rounded-md border border-line bg-surface px-2 text-[13px] text-fg-2 shadow-sm hover:border-[#2e303a] hover:text-fg max-md:h-10 max-md:text-sm",
            collapsed ? "w-8 justify-center px-0" : "flex-1",
          )}
        >
          <SquarePen className="size-3.5" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">New issue</span>
              <Kbd>C</Kbd>
            </>
          )}
        </button>
        <button
          onClick={() => openPalette()}
          title="Command menu (Ctrl K)"
          className="flex size-7 max-md:size-10 items-center justify-center rounded-md border border-line bg-surface text-fg-2 hover:text-fg"
        >
          <Search className="size-3.5" />
        </button>
      </div>

      <nav className="flex flex-col gap-px px-2">
        <NavItem href="/" icon={House} label="Dashboard" hint="G D" collapsed={collapsed} />
        <NavItem href="/issues" icon={Layers} label="All issues" hint="G I" collapsed={collapsed} />
        <NavItem
          href="/reviews"
          icon={Brain}
          label="Reviews"
          hint="G R"
          collapsed={collapsed}
          badge={
            player?.today.reviewsDue ? (
              <span className="relative rounded-full bg-accent/20 px-1.5 font-mono text-2xs text-accent-2 group-hover:hidden">{player.today.reviewsDue}</span>
            ) : undefined
          }
        />
        <NavItem
          href="/habits"
          icon={Repeat}
          label="Habits & Dailies"
          hint="G H"
          collapsed={collapsed}
          badge={
            dailiesLeft > 0 ? (
              <span className="relative rounded-full bg-flame/15 px-1.5 font-mono text-2xs text-flame group-hover:hidden">{dailiesLeft}</span>
            ) : undefined
          }
        />
        <NavItem href="/shop" icon={ShoppingBag} label="Rewards shop" hint="G S" collapsed={collapsed} />
      </nav>

      <div className="mt-5 flex min-h-0 flex-1 flex-col">
        {!collapsed && (
          <div className="group flex h-7 items-center px-4 text-2xs font-medium text-faint">
            <span className="flex-1">Projects</span>
            <button
              onClick={startAdding}
              className="rounded p-0.5 opacity-0 transition-opacity hover:bg-surface-2 hover:text-fg-2 group-hover:opacity-100"
              title="New project"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        )}
        <div className="flex flex-col gap-px overflow-y-auto px-2">
          {projects
            ?.filter((p) => !p.archived)
            .map((p) => {
              const active = path.startsWith(`/projects/${p.slug}`);
              const open = p.counts.todo + p.counts.in_progress;
              return (
                <Link
                  key={p.id}
                  href={`/projects/${p.slug}`}
                  title={collapsed ? p.name : undefined}
                  className={cn(
                    "group flex h-7 items-center gap-2.5 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-2 hover:text-fg max-md:h-10 max-md:text-sm",
                    active && "bg-surface-2 text-fg",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <span
                    className="flex size-4 shrink-0 items-center justify-center rounded text-[10px]"
                    style={{ color: p.color, background: `${p.color}1f` }}
                  >
                    {p.icon}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate">{p.name}</span>
                      <span className="font-mono text-2xs text-faint group-hover:hidden">{open || ""}</span>
                      <span className="hidden font-mono text-2xs text-faint group-hover:inline">
                        {p.weekSec ? formatDuration(p.weekSec) : ""}
                      </span>
                    </>
                  )}
                </Link>
              );
            })}
          <AnimatePresence>
            {adding && !collapsed && (
              <motion.input
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 28 }}
                exit={{ opacity: 0, height: 0 }}
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={submit}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") submit();
                  if (e.key === "Escape") {
                    setName("");
                    setAdding(false);
                  }
                }}
                placeholder="Project name…"
                className="rounded-md border border-accent/40 bg-surface px-2 text-[13px] text-fg outline-none placeholder:text-faint"
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="border-t border-line-soft p-2">
        <NavItem href="/settings" icon={Settings} label="Settings" collapsed={collapsed} />
        <Account collapsed={collapsed} />
      </div>
    </>
  );
}

/** Who's signed in, with a one-click log out (latest changes go to the cloud first). */
function Account({ collapsed }: { collapsed: boolean }) {
  const { data: p } = usePlayer();
  if (!p) return null;
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };
  return (
    <div className={cn("mt-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted", collapsed && "justify-center px-0")}>
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-3 text-2xs font-semibold uppercase text-fg-2" title={p.username}>
        {(p.name || p.username).slice(0, 1)}
      </span>
      {!collapsed && <span className="min-w-0 flex-1 truncate">{p.username}</span>}
      {!collapsed && (
        <button onClick={() => void logout()} className="text-faint hover:text-fg max-md:p-2" title="Log out" aria-label="Log out">
          <LogOut className="size-3.5" />
        </button>
      )}
    </div>
  );
}
