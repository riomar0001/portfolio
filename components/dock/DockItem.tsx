"use client";

import { useRef } from "react";
import { AppTile } from "@/components/ui/AppTile";
import { useWindowManager } from "@/context/WindowManagerContext";
import { useHoverTween } from "@/hooks/useHoverTween";
import type { DesktopApp } from "@/types/content";

export function DockItem({ app }: { app: DesktopApp }) {
  const { state, openWindow, registerDockItem } = useWindowManager();
  const labelRef = useRef<HTMLSpanElement>(null);
  const hover = useHoverTween(
    labelRef,
    () => ({ opacity: 1, y: 0, duration: 0.2, overwrite: "auto" }),
    { opacity: 0, y: 6, duration: 0.2, overwrite: "auto" },
  );

  return (
    <button
      type="button"
      ref={(el) => registerDockItem(app.id, el)}
      data-dock={app.id}
      aria-label={app.label}
      onClick={(e) => openWindow(app.id, e.currentTarget)}
      {...hover}
      className="relative flex w-11 flex-none cursor-pointer flex-col items-center gap-1"
    >
      <span
        ref={labelRef}
        className="mono pointer-events-none absolute bottom-[calc(100%+34px)] left-1/2 -translate-x-1/2 rounded-lg bg-navy/90 px-[9px] py-1 text-[11px] whitespace-nowrap text-white opacity-0"
        style={{ transform: "translateY(6px)" }}
      >
        {app.label}
      </span>
      <AppTile app={app} size="sm" />
      <span
        className="size-[5px] rounded-full bg-ink"
        style={{ opacity: state.open[app.id] ? 1 : 0 }}
      />
    </button>
  );
}
