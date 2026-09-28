"use client";

import { useEffect, useRef } from "react";
import { useTerminalSession } from "@/context/TerminalContext";
import { useStickToBottom } from "@/hooks/useStickToBottom";
import { isSecretMode } from "@/hooks/useTerminal";
import { terminal } from "@/lib/content";
import type { TerminalLineKind } from "@/lib/terminal/commands";

const lineColors: Record<TerminalLineKind, string> = {
  cmd: "text-white",
  out: "text-[#dce9f3]",
  hi: "text-[#9fdcff]",
  dim: "text-[#a9bfd0]",
  err: "text-[#ffb4a4]",
};

export function TerminalApp() {
  const { lines, input, setInput, submit, cancel, mode, prompt } = useTerminalSession();
  const screenRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useStickToBottom(screenRef, lines, { upTo: "[data-win]" });

  const secret = isSecretMode(mode);
  const prompting = secret || mode.kind === "email";

  // Keep focus on the prompt while it asks for credentials.
  useEffect(() => {
    if (prompting) inputRef.current?.focus();
  }, [prompting, mode.kind]);

  const autoComplete =
    mode.kind === "email"
      ? "username"
      : mode.kind === "password" || mode.kind === "passwd-current"
        ? "current-password"
        : secret
          ? "new-password"
          : "off";

  return (
    <div
      ref={screenRef}
      data-fill=""
      onClick={() => inputRef.current?.focus()}
      className="mono h-[min(360px,50vh)] cursor-text overflow-auto px-4 py-3.5 text-[13px] leading-[1.6]"
    >
      {lines.map((line, i) => (
        <div key={i} className={`whitespace-pre-wrap ${lineColors[line.kind]}`}>
          {line.text}
        </div>
      ))}
      <div className="flex gap-2 text-sky">
        <span className="whitespace-nowrap">{prompt}</span>
        <input
          ref={inputRef}
          value={input}
          type={secret ? "password" : "text"}
          name={secret ? "password" : mode.kind === "email" ? "email" : "command"}
          autoComplete={autoComplete}
          readOnly={mode.kind === "busy"}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit(input);
            else if (e.key === "Escape" || (e.ctrlKey && e.key.toLowerCase() === "c" && !window.getSelection()?.toString())) {
              cancel();
            }
          }}
          spellCheck={false}
          autoCapitalize="off"
          aria-label={terminal.inputLabel}
          className="min-w-0 flex-1 border-none bg-transparent text-paper caret-sky outline-none"
        />
      </div>
    </div>
  );
}
