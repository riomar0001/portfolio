"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { usePortfolio } from "@/context/PortfolioContext";
import type { GlassSettings } from "@/lib/glass";

type GlassContextValue = {
  /** What the page renders: the admin's unsaved preview if any, else the saved settings. */
  settings: GlassSettings;
  saved: GlassSettings;
  /** Show unsaved settings on this page only; null drops the preview. */
  preview: (draft: GlassSettings | null) => void;
};

const GlassContext = createContext<GlassContextValue | null>(null);

export function GlassProvider({ children }: { children: ReactNode }) {
  const { glass: saved } = usePortfolio();
  const [draft, setDraft] = useState<GlassSettings | null>(null);
  const settings = draft ?? saved;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--glass-tint", `${settings.tint}%`);
    return () => {
      root.style.removeProperty("--glass-tint");
    };
  }, [settings.tint]);

  const value = useMemo(() => ({ settings, saved, preview: setDraft }), [settings, saved]);
  return <GlassContext value={value}>{children}</GlassContext>;
}

export function useGlass(): GlassContextValue {
  const ctx = useContext(GlassContext);
  if (!ctx) throw new Error("useGlass must be used inside <GlassProvider>");
  return ctx;
}
