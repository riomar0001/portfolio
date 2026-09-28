"use client";

import { useWindowManager } from "@/context/WindowManagerContext";
import { welcome } from "@/lib/content";

export function WelcomeApp() {
  const { openWindow } = useWindowManager();
  const hint = welcome.terminalHint;

  return (
    <div className="p-5">
      <h2 className="mb-2.5 text-[22px] leading-[1.1] font-bold tracking-[-.02em]">{welcome.heading}</h2>
      <div className="flex flex-col gap-2 text-[14px] leading-[1.55]">
        {welcome.lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
        <span>
          {hint.before}{" "}
          <kbd className="mono rounded bg-ink px-1.5 py-px text-[12px] text-sky">{hint.command}</kbd>
          {hint.after}
        </span>
      </div>
      <button
        type="button"
        onClick={(e) => openWindow("terminal", e.currentTarget)}
        className="mono mt-3.5 cursor-pointer rounded-lg bg-ink px-3 py-2 text-[12px] text-sky"
      >
        {welcome.cta}
      </button>
    </div>
  );
}
