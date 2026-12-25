"use client";

import { cn } from "@/lib/utils";

/**
 * On/off switch. The knob is anchored to the left edge (`left-0`) and slid with a transform;
 * without the anchor a button centres its content and the knob ends up past the track.
 */
export function Switch({
  on,
  onChange,
  size = "md",
  label,
  className,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  size?: "sm" | "md";
  label?: string;
  className?: string;
}) {
  const s =
    size === "sm"
      ? { track: "h-4 w-7", knob: "size-3", on: "translate-x-[14px]" }
      : { track: "h-5 w-9", knob: "size-4", on: "translate-x-[18px]" };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full p-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        s.track,
        on ? "bg-accent" : "bg-surface-3",
        // a bigger invisible hit area for fingers
        "before:absolute before:-inset-2 before:content-['']",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 rounded-full bg-white shadow transition-transform duration-200",
          s.knob,
          on ? s.on : "translate-x-[2px]",
        )}
      />
    </button>
  );
}
