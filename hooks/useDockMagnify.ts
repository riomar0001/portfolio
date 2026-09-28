"use client";

import { type RefObject, useRef } from "react";
import { gsap } from "@/lib/gsap";

const BASE_SIZE = 44;
const RADIUS = 120;
const MAX_GROWTH = 0.7;

/** macOS-style dock magnification. Items are `[data-dock]` with a `[data-tile]` inside. */
export function useDockMagnify(dockRef: RefObject<HTMLElement | null>) {
  const centers = useRef<number[]>([]);

  const parts = () => {
    const items = Array.from(dockRef.current?.querySelectorAll<HTMLElement>("[data-dock]") ?? []);
    const tiles = items.map((it) => it.querySelector<HTMLElement>("[data-tile]")!);
    return { items, tiles };
  };

  const measure = () => {
    centers.current = parts().items.map((it) => {
      const b = it.getBoundingClientRect();
      return b.left + b.width / 2;
    });
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!centers.current.length) measure();
    const { items, tiles } = parts();
    items.forEach((item, i) => {
      const k = Math.max(0, 1 - Math.abs(e.clientX - centers.current[i]) / RADIUS);
      const scale = 1 + k * k * MAX_GROWTH;
      gsap.to(item, { width: BASE_SIZE * scale, duration: 0.18, ease: "power2.out", overwrite: "auto" });
      gsap.to(tiles[i], { scale, duration: 0.18, ease: "power2.out", overwrite: "auto" });
    });
  };

  const onMouseLeave = () => {
    centers.current = [];
    const { items, tiles } = parts();
    gsap.to(items, { width: BASE_SIZE, duration: 0.45, ease: "power3.out", overwrite: "auto" });
    gsap.to(tiles, { scale: 1, duration: 0.45, ease: "power3.out", overwrite: "auto" });
  };

  return { onMouseEnter: measure, onMouseMove, onMouseLeave };
}
