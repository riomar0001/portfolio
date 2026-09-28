"use client";

import { useRef } from "react";
import { useDockMagnify } from "@/hooks/useDockMagnify";
import { useCms } from "@/context/CmsContext";
import { visibleApps } from "@/lib/content";
import { DockItem } from "./DockItem";

export function Dock() {
  const dockRef = useRef<HTMLElement>(null);
  const magnify = useDockMagnify(dockRef);
  const { isRoot } = useCms();

  return (
    <nav
      ref={dockRef}
      data-dockbar=""
      {...magnify}
      className="absolute bottom-3 left-1/2 z-140 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-end gap-2 rounded-[18px] border border-white/70 bg-white/50 px-2.5 py-2 shadow-tile backdrop-blur-[20px] backdrop-saturate-160"
    >
      {visibleApps(isRoot).map((app) => (
        <DockItem key={app.id} app={app} />
      ))}
    </nav>
  );
}
