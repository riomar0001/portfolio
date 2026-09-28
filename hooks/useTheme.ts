"use client";

import { useCallback, useSyncExternalStore } from "react";
import { type Theme, type ThemePref, currentTheme, readThemePref, setThemePref, subscribeTheme } from "@/lib/theme";

/** The resolved theme, the stored preference, and setters. */
export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribeTheme, currentTheme, () => "light");
  const pref = useSyncExternalStore<ThemePref>(subscribeTheme, readThemePref, () => "system");
  const toggle = useCallback(() => setThemePref(currentTheme() === "dark" ? "light" : "dark"), []);
  return { theme, pref, setPref: setThemePref, toggle };
}
