"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { type ChatMessage, requestChatReply } from "@/lib/chat/client";
import { chat } from "@/lib/content";
import { interpolate } from "@/lib/format";
import type { AppId } from "@/types/content";

/** Mau AI conversation state. `onOpenWindow` runs when the assistant asks to open an app. */
export function useChat({ email, onOpenWindow }: { email: string; onOpenWindow: (app: AppId) => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", content: chat.greeting }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  // Groups this thread's exchanges into one session in the chat logs.
  const [sessionId] = useState(() => crypto.randomUUID());

  // Read inside the async `ask` without re-creating it on every keystroke.
  const messagesRef = useRef(messages);
  const busyRef = useRef(false);

  const ask = useCallback(
    async (raw: string) => {
      const text = raw.trim().slice(0, chat.maxInputChars);
      if (!text || busyRef.current) return;

      const history: ChatMessage[] = [...messagesRef.current, { role: "user", content: text }];
      messagesRef.current = history;
      busyRef.current = true;
      setMessages(history);
      setInput("");
      setBusy(true);

      let reply: ChatMessage;
      try {
        // The greeting is UI copy, not part of the conversation; the server trims history further.
        const res = await requestChatReply(history.slice(1), sessionId);
        if (res.openWindow) onOpenWindow(res.openWindow);
        reply = { role: "assistant", content: res.reply.trim() || "…", sig: res.sig };
      } catch {
        reply = { role: "assistant", content: interpolate(chat.replies.fallback, { email }) };
      }

      const next = [...messagesRef.current, reply];
      messagesRef.current = next;
      busyRef.current = false;
      setMessages(next);
      setBusy(false);
    },
    [email, onOpenWindow, sessionId],
  );

  return useMemo(() => ({ messages, input, setInput, busy, ask }), [messages, input, busy, ask]);
}

export type ChatSession = ReturnType<typeof useChat>;
