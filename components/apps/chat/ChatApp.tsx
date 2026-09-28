"use client";

import { useRef } from "react";
import { useChatSession } from "@/context/ChatContext";
import { useStickToBottom } from "@/hooks/useStickToBottom";
import { chat } from "@/lib/content";
import { ChatBubble } from "./ChatBubble";
import { ChatComposer } from "./ChatComposer";
import { TypingIndicator } from "./TypingIndicator";

export function ChatApp() {
  const { messages, input, setInput, busy, ask } = useChatSession();
  const threadRef = useRef<HTMLDivElement>(null);
  const showSuggestions = messages.length < 2 && !busy;

  useStickToBottom(threadRef, `${messages.length}:${busy}`);

  return (
    <div data-fill="" className="flex h-[min(480px,calc(100vh-210px))] flex-col">
      <div ref={threadRef} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-4" aria-live="polite">
        {messages.map((m, i) => (
          <ChatBubble key={i} message={m} />
        ))}
        {busy && <TypingIndicator />}
      </div>

      {showSuggestions && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {chat.suggestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => ask(q)}
              className="cursor-pointer rounded-full border border-white/80 bg-white/55 px-[11px] py-[7px] text-[12px] font-semibold text-ink hover:bg-white"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <ChatComposer value={input} onChange={setInput} onSubmit={() => ask(input)} />
    </div>
  );
}
