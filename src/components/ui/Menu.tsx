"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePhone } from "@/hooks/media";
import { sfx } from "@/sfx/sound-engine";
import { cn } from "@/lib/utils";

export interface MenuItem<K extends string | number = string | number> {
  key: K;
  label: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  selected?: boolean;
  danger?: boolean;
  /** Text used for type-to-filter. */
  search?: string;
}

interface MenuProps<K extends string | number> {
  trigger: (p: { ref: (el: HTMLElement | null) => void; onClick: (e: React.MouseEvent) => void; "aria-expanded": boolean }) => ReactNode;
  items: MenuItem<K>[];
  onSelect: (key: K) => void;
  /** Keep the menu open after selection (multi-select, e.g. labels). */
  multi?: boolean;
  filter?: boolean;
  placeholder?: string;
  width?: number;
  align?: "start" | "end";
  footer?: ReactNode;
}

export function Menu<K extends string | number>({
  trigger,
  items,
  onSelect,
  multi,
  filter,
  placeholder = "Filter…",
  width = 220,
  align = "start",
  footer,
}: MenuProps<K>) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const anchor = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sheet = usePhone(); // phones: menus open as a bottom sheet

  const shown = filter && q ? items.filter((i) => (i.search ?? String(i.label)).toLowerCase().includes(q.toLowerCase())) : items;

  const place = useCallback(() => {
    const r = anchor.current?.getBoundingClientRect();
    if (!r) return;
    const h = panel.current?.offsetHeight ?? 240;
    let top = r.bottom + 4;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
    let left = align === "end" ? r.right - width : r.left;
    left = Math.min(Math.max(8, left), window.innerWidth - width - 8);
    setPos({ top, left });
  }, [align, width]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place, shown.length]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (panel.current?.contains(e.target as Node) || anchor.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onScroll = (e: Event) => {
      // A bottom sheet doesn't follow its anchor, so scrolling (or the phone keyboard opening) can't strand it.
      if (sheet || panel.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place, sheet]);

  useEffect(() => {
    if (open) {
      setQ("");
      const sel = items.findIndex((i) => i.selected);
      setActive(sel >= 0 && !multi ? sel : 0);
      // On phones, don't focus the filter box: that would pop the keyboard over the list.
      requestAnimationFrame(() =>
        (sheet ? panel.current : panel.current?.querySelector<HTMLElement>("input,[data-menu-panel]"))?.focus({ preventScroll: true }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const choose = (k: K) => {
    sfx().click();
    onSelect(k);
    if (!multi) setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      anchor.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(shown.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = shown[active];
      if (it) choose(it.key);
    } else if (!filter && /^[0-9]$/.test(e.key)) {
      const it = shown[Number(e.key) - 1];
      if (it) choose(it.key);
    }
  };

  return (
    <>
      {trigger({
        ref: (el) => {
          anchor.current = el;
        },
        onClick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        },
        "aria-expanded": open,
      })}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && sheet && (
              <motion.div
                key="menu-scrim"
                className="fixed inset-0 z-[79] bg-black/50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
              />
            )}
            {open && (
              <motion.div
                key="menu-panel"
                ref={panel}
                data-menu-panel
                tabIndex={-1}
                onKeyDown={onKey}
                onClick={(e) => e.stopPropagation()}
                initial={sheet ? { y: "100%" } : { opacity: 0, scale: 0.97, y: -4 }}
                animate={sheet ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
                exit={sheet ? { y: "100%", transition: { duration: 0.18 } } : { opacity: 0, scale: 0.98, y: -2, transition: { duration: 0.1 } }}
                transition={{ type: "spring", stiffness: 520, damping: sheet ? 42 : 34 }}
                style={sheet ? undefined : { top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }}
                className={cn(
                  "fixed z-[80] overflow-hidden border border-line bg-surface-2/95 shadow-2xl shadow-black/50 outline-none backdrop-blur-xl",
                  sheet ? "inset-x-0 bottom-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)]" : "rounded-lg",
                )}
              >
                {sheet && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-surface-3" aria-hidden />}
                {filter && (
                  <input
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setActive(0);
                    }}
                    placeholder={placeholder}
                    className="w-full border-b border-line bg-transparent px-3 py-2 text-[13px] text-fg outline-none placeholder:text-faint max-md:px-4 max-md:py-3"
                  />
                )}
                <div className={cn("overflow-y-auto overscroll-contain p-1", sheet ? "max-h-[60dvh] p-2" : "max-h-72")}>
                  {shown.length === 0 && <div className="px-2.5 py-2 text-muted">No matches</div>}
                  {shown.map((it, i) => (
                    <button
                      key={it.key}
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      // Keep focus in the filter box, so you can type the next search right away.
                      onMouseDown={(e) => filter && !sheet && e.preventDefault()}
                      onClick={() => choose(it.key)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-fg-2 max-md:gap-3 max-md:px-3 max-md:py-3 max-md:text-sm",
                        i === active && "bg-surface-3 text-fg",
                        it.danger && "text-hp",
                      )}
                    >
                      {it.icon && <span className="flex w-4 shrink-0 justify-center">{it.icon}</span>}
                      <span className="flex-1 truncate">{it.label}</span>
                      {it.selected && <Check className="size-3.5 text-fg-2" />}
                      {it.hint !== undefined && <span className="font-mono text-2xs text-faint">{it.hint}</span>}
                    </button>
                  ))}
                </div>
                {footer}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
