"use client";

import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef } from "react";
import { useWindowManager } from "@/context/WindowManagerContext";
import { clamp } from "@/lib/format";
import { MIN_WINDOW_HEIGHT, MIN_WINDOW_WIDTH, applyFrameSize } from "@/lib/windows/geometry";
import type { WindowId } from "@/types/content";

export type ResizeDirection = "x" | "y" | "xy";

/** Pointer-driven resizing from the right edge, bottom edge or corner, clamped to the desktop. */
export function useWindowResize(id: WindowId, frameRef: RefObject<HTMLElement | null>) {
  const { geometry, desktopRef, focusWindow } = useWindowManager();
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  return useCallback(
    (dir: ResizeDirection) => (e: ReactPointerEvent) => {
      const el = frameRef.current;
      const desk = desktopRef.current;
      if (!el || !desk) return;
      e.preventDefault();
      e.stopPropagation();
      focusWindow(id);

      const startX = e.clientX;
      const startY = e.clientY;
      const startW = el.offsetWidth;
      const startH = el.offsetHeight;

      const move = (ev: PointerEvent) => {
        const d = desk.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const g = (geometry.current[id] ??= {});
        const cur = g.size ?? { w: el.offsetWidth, h: el.offsetHeight };
        const w = dir.includes("x")
          ? clamp(startW + ev.clientX - startX, MIN_WINDOW_WIDTH, d.right - r.left - 6)
          : cur.w;
        const h = dir.includes("y")
          ? clamp(startH + ev.clientY - startY, MIN_WINDOW_HEIGHT, d.bottom - r.top - 6)
          : cur.h;
        g.size = { w, h };
        applyFrameSize(el, g.size);
      };

      const stop = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", stop);
        document.body.style.userSelect = "";
        stopRef.current = null;
      };

      document.body.style.userSelect = "none";
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", stop);
      stopRef.current = stop;
    },
    [id, frameRef, geometry, desktopRef, focusWindow],
  );
}
