"use client";

import type { RefObject } from "react";
import { gsap } from "@/lib/gsap";

/**
 * Returns mouse enter/leave handlers that tween `targetRef`.
 * `enter` is a factory so each hover can vary (e.g. a random tilt).
 */
export function useHoverTween(
  targetRef: RefObject<HTMLElement | null>,
  enter: () => gsap.TweenVars,
  leave: gsap.TweenVars,
) {
  return {
    onMouseEnter: () => {
      if (targetRef.current) gsap.to(targetRef.current, enter());
    },
    onMouseLeave: () => {
      if (targetRef.current) gsap.to(targetRef.current, leave);
    },
  };
}
