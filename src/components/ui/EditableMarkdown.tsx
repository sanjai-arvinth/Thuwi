"use client";

import { useEffect, useRef, useState } from "react";
import { Markdown } from "./Markdown";

/** Click to edit, blur / Ctrl+Enter to save. Shows rendered markdown otherwise. */
export function EditableMarkdown({
  value,
  onSave,
  placeholder = "Add a description…",
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      ref.current.style.height = "auto";
      ref.current.style.height = `${ref.current.scrollHeight}px`;
    }
  }, [editing]);

  const save = () => {
    setEditing(false);
    if (draft !== value) onSave(draft);
  };

  if (editing) {
    return (
      <textarea
        ref={ref}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
        onBlur={save}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
        }}
        className="min-h-32 w-full resize-none rounded-lg border border-line bg-bg/50 p-3 font-mono text-[12.5px] leading-relaxed text-fg-2 outline-none focus:border-[#33364a]"
      />
    );
  }
  return (
    <div onClick={(e) => (e.target as HTMLElement).closest("a,input") || setEditing(true)} className="-mx-2 cursor-text rounded-lg px-2 py-1 hover:bg-surface-2/40">
      {value.trim() ? <Markdown>{value}</Markdown> : <div className="text-[13.5px] text-faint">{placeholder}</div>}
    </div>
  );
}
