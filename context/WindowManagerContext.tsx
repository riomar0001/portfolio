"use client";

import { createContext, type ReactNode, useContext } from "react";
import { type WindowManager, useWindowManagerStore } from "@/hooks/useWindowManagerStore";

const WindowManagerContext = createContext<WindowManager | null>(null);

export function WindowManagerProvider({ isMobile, children }: { isMobile: boolean; children: ReactNode }) {
  const manager = useWindowManagerStore(isMobile);
  return <WindowManagerContext value={manager}>{children}</WindowManagerContext>;
}

export function useWindowManager(): WindowManager {
  const ctx = useContext(WindowManagerContext);
  if (!ctx) throw new Error("useWindowManager must be used inside <WindowManagerProvider>");
  return ctx;
}
