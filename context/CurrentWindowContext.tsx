"use client";

import { createContext, useContext } from "react";
import type { WindowId } from "@/types/content";

/** Which window a component is rendered in — lets CMS controls open their editor in place. */
export const CurrentWindowContext = createContext<WindowId | null>(null);

export function useCurrentWindow(): WindowId {
  const id = useContext(CurrentWindowContext);
  if (!id) throw new Error("useCurrentWindow must be used inside a <Window>");
  return id;
}
