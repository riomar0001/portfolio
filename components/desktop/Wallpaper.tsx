"use client";

import { useRef } from "react";
import { useWallpaperMotion } from "@/hooks/useWallpaperMotion";

export function Wallpaper() {
  const orbRef = useRef<HTMLDivElement>(null);
  const shardRef = useRef<HTMLDivElement>(null);
  useWallpaperMotion(orbRef, shardRef);

  return (
    <>
      <div
        ref={orbRef}
        data-orb=""
        className="bg-orb absolute -right-[12vw] -bottom-[22vw] size-[58vw] min-h-[420px] min-w-[420px] rounded-full border border-edge/60"
      />
      <div
        ref={shardRef}
        className="bg-shard absolute top-[14vh] right-[30vw] size-[13vw] min-h-[110px] min-w-[110px] border border-edge/85 backdrop-blur-[10px]"
      />
    </>
  );
}
