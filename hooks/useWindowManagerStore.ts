"use client";

import { useCallback, useMemo, useReducer, useRef } from "react";
import { trackAppOpen } from "@/lib/analytics/client";
import { windows } from "@/lib/content";
import type { WindowGeometry } from "@/lib/windows/geometry";
import { createInitialState, windowReducer } from "@/lib/windows/reducer";
import type { WindowId } from "@/types/content";

/**
 * Owns which windows are open and their stacking order (React state), plus the
 * imperative bits GSAP needs: remembered geometry, the desktop bounds element
 * and dock item elements (refs, so drags don't re-render the tree).
 */
export function useWindowManagerStore(isMobile: boolean) {
  const [state, dispatch] = useReducer(windowReducer, isMobile, (mobile) =>
    createInitialState(windows.initial[mobile ? "mobile" : "desktop"]),
  );

  const geometry = useRef<Partial<Record<WindowId, WindowGeometry>>>({});
  const desktopRef = useRef<HTMLDivElement>(null);
  const dockItems = useRef(new Map<WindowId, HTMLElement>());

  const openWindow = useCallback((id: WindowId, source?: Element | null) => {
    dispatch({ type: "open", id, rect: source?.getBoundingClientRect() ?? null });
    trackAppOpen(id);
  }, []);
  const focusWindow = useCallback((id: WindowId) => dispatch({ type: "focus", id }), []);
  const closeWindow = useCallback((id: WindowId) => dispatch({ type: "close", id }), []);

  const registerDockItem = useCallback((id: WindowId, el: HTMLElement | null) => {
    if (el) dockItems.current.set(id, el);
    else dockItems.current.delete(id);
  }, []);

  return useMemo(
    () => ({
      state,
      isMobile,
      openWindow,
      focusWindow,
      closeWindow,
      registerDockItem,
      geometry,
      desktopRef,
      dockItems,
    }),
    [state, isMobile, openWindow, focusWindow, closeWindow, registerDockItem],
  );
}

export type WindowManager = ReturnType<typeof useWindowManagerStore>;
