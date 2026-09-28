"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { PortfolioContent } from "@/types/portfolio";

const PortfolioContext = createContext<PortfolioContent | null>(null);

/** CMS-managed content fetched on the server. Updates flow in when a CMS write refreshes the page. */
export function PortfolioProvider({ content, children }: { content: PortfolioContent; children: ReactNode }) {
  return <PortfolioContext value={content}>{children}</PortfolioContext>;
}

export function usePortfolio(): PortfolioContent {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error("usePortfolio must be used inside <PortfolioProvider>");
  return ctx;
}
