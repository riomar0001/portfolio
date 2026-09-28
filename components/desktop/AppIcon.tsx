"use client";

import { useRef } from "react";
import { AppTile } from "@/components/ui/AppTile";
import { useWindowManager } from "@/context/WindowManagerContext";
import { useHoverTween } from "@/hooks/useHoverTween";
import { cn } from "@/lib/cn";
import { gsap } from "@/lib/gsap";
import type { DesktopApp } from "@/types/content";

/** Launcher icon: tile + label. Tilts playfully on hover. */
export function AppIcon({ app, className }: { app: DesktopApp; className?: string }) {
  const { openWindow } = useWindowManager();
  const tileRef = useRef<HTMLDivElement>(null);
  const hover = useHoverTween(
    tileRef,
    () => ({ rotate: gsap.utils.random(-8, 8), scale: 1.08, duration: 0.3, ease: "back.out(3)" }),
    { rotate: 0, scale: 1, duration: 0.4, ease: "power3.out" },
  );

  return (
    <button
      type="button"
      data-icon=""
      onClick={(e) => openWindow(app.id, e.currentTarget)}
      {...hover}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-1.5 rounded-[10px] px-1 py-1.5 hover:bg-glass/30",
        className,
      )}
    >
      <AppTile ref={tileRef} app={app} />
      <span className="text-[12px] font-semibold">{app.label}</span>
    </button>
  );
}
