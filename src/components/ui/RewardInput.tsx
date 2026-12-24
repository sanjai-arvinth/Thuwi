"use client";

import { Gift, X } from "lucide-react";
import { useId } from "react";
import { useRewards, useTreats } from "@/hooks/data";
import { cn } from "@/lib/utils";

/**
 * Free-text custom reward with suggestions from your shop rewards and past treats.
 * Saves on blur / Enter; the × clears it (back to earning gold).
 */
export function RewardInput({
  value,
  onSave,
  className,
  placeholder = "e.g. Watch an episode",
}: {
  value: string;
  onSave: (v: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const list = useId();
  const { data: rewards = [] } = useRewards();
  const { data: treats = [] } = useTreats();
  const suggestions = [...new Set([...rewards.filter((r) => r.kind === "custom").map((r) => r.title), ...treats.map((t) => t.title)])];
  return (
    <div className={cn("group relative flex items-center", className)}>
      <Gift className={cn("pointer-events-none absolute left-2 size-3.5", value ? "text-gold" : "text-faint")} />
      <input
        key={value}
        defaultValue={value}
        list={list}
        maxLength={200}
        placeholder={placeholder}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v !== value) onSave(v);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
        className={cn(
          "h-7 w-full rounded-md border bg-bg/50 pl-7 pr-6 text-xs outline-none placeholder:text-faint focus:border-[#33364a]",
          value ? "border-gold/30 text-fg" : "border-line text-fg-2",
        )}
      />
      {value && (
        <button type="button" onClick={() => onSave("")} title="Remove reward" className="absolute right-1.5 rounded p-0.5 text-faint hover:text-fg">
          <X className="size-3" />
        </button>
      )}
      <datalist id={list}>
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}
