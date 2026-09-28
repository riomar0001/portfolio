"use client";

import type { RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

/** Mouse parallax for the two wallpaper shapes, plus a slow spin on the glass shard. */
export function useWallpaperMotion(
  orbRef: RefObject<HTMLElement | null>,
  shardRef: RefObject<HTMLElement | null>,
) {
  useGSAP(() => {
    const orb = orbRef.current;
    const shard = shardRef.current;
    if (!orb || !shard) return;

    const orbX = gsap.quickTo(orb, "x", { duration: 1.6, ease: "power3" });
    const orbY = gsap.quickTo(orb, "y", { duration: 1.6, ease: "power3" });
    const shardX = gsap.quickTo(shard, "x", { duration: 2.2, ease: "power3" });
    const shardY = gsap.quickTo(shard, "y", { duration: 2.2, ease: "power3" });

    const onMove = (e: MouseEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      orbX(nx * -50);
      orbY(ny * -40);
      shardX(nx * 70);
      shardY(ny * 50);
    };
    window.addEventListener("mousemove", onMove);
    gsap.to(shard, { rotate: 360, duration: 30, repeat: -1, ease: "none" });

    return () => window.removeEventListener("mousemove", onMove);
  });
}
