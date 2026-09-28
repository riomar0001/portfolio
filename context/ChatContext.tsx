"use client";

import { createContext, type ReactNode, useContext } from "react";
import { type ChatSession, useChat } from "@/hooks/useChat";
import { usePortfolio } from "./PortfolioContext";
import { useWindowManager } from "./WindowManagerContext";

const ChatContext = createContext<ChatSession | null>(null);

/** Lives above the windows so the conversation survives closing the chat window. */
export function ChatProvider({ children }: { children: ReactNode }) {
  const { openWindow } = useWindowManager();
  const { profile } = usePortfolio();
  const session = useChat({ email: profile.email, onOpenWindow: openWindow });
  return <ChatContext value={session}>{children}</ChatContext>;
}

export function useChatSession(): ChatSession {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChatSession must be used inside <ChatProvider>");
  return ctx;
}
