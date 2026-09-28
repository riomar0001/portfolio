"use client";

import { useCallback, useSyncExternalStore } from "react";
import { site } from "@/lib/content";

/** True below the site's mobile breakpoint. Always `false` during SSR. */
export function useIsMobile(breakpoint = site.mobileBreakpoint): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
  }, []);

  return useSyncExternalStore(
    subscribe,
    // A 0 width means the page isn't laid out yet (hidden iframe/tab), not a tiny screen.
    () => window.innerWidth > 0 && window.innerWidth < breakpoint,
    () => false,
  );
}
