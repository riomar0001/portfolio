"use client";

import { createContext, type ReactNode, useCallback, useContext } from "react";
import { type TerminalSession, useTerminal } from "@/hooks/useTerminal";
import type { AppId } from "@/types/content";
import { useChatSession } from "./ChatContext";
import { useCms } from "./CmsContext";
import { usePortfolio } from "./PortfolioContext";
import { useWindowManager } from "./WindowManagerContext";

const TerminalContext = createContext<TerminalSession | null>(null);

/** Lives above the windows so scrollback survives closing the terminal window. */
export function TerminalProvider({ children }: { children: ReactNode }) {
  const { openWindow } = useWindowManager();
  const { ask } = useChatSession();
  const content = usePortfolio();
  const cms = useCms();

  const onOpen = useCallback((app: AppId) => openWindow(app), [openWindow]);
  const onAsk = useCallback(
    (question: string) => {
      openWindow("chat");
      if (question) ask(question);
    },
    [openWindow, ask],
  );

  const session = useTerminal({ content, root: cms, onOpen, onAsk });
  return <TerminalContext value={session}>{children}</TerminalContext>;
}

export function useTerminalSession(): TerminalSession {
  const ctx = useContext(TerminalContext);
  if (!ctx) throw new Error("useTerminalSession must be used inside <TerminalProvider>");
  return ctx;
}
