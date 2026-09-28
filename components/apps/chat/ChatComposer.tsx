"use client";

import { useLayoutEffect, useRef } from "react";
import { chat } from "@/lib/content";

/** Grows with its content up to this height, then scrolls. */
const MAX_HEIGHT = 160;

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

/** Auto-growing message box: Enter sends, Shift+Enter adds a new line. */
export function ChatComposer({ value, onChange, onSubmit }: ChatComposerProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
    el.style.overflowY = el.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [value]);

  return (
    <div className="flex items-end gap-2 border-t border-white/70 bg-white/25 p-3">
      <textarea
        ref={ref}
        rows={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={chat.placeholder}
        maxLength={chat.maxInputChars}
        aria-label={chat.inputLabel}
        className="min-w-0 flex-1 resize-none rounded-xl border border-white/80 bg-white/70 px-3.5 py-[11px] text-[14px] leading-[1.4] text-ink outline-none"
      />
      <button
        type="button"
        onClick={onSubmit}
        className="cursor-pointer rounded-xl bg-azure px-4 py-[11px] text-[14px] leading-[1.4] font-semibold text-white shadow-tile"
      >
        {chat.sendLabel}
      </button>
    </div>
  );
}
