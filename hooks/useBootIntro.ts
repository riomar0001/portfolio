"use client";

import type { RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

/** Hard stop in case the timeline stalls (background tab, throttled rAF). */
const FALLBACK_MS = 3400;

/**
 * Boot sequence: boot screen → menubar → icons/widgets/dock → windows → wordmark.
 * Elements opt in through data attributes, so it must run after the whole
 * desktop has mounted (call it from the component that renders the desktop).
 */
export function useBootIntro(rootRef: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const q = gsap.utils.selector(rootRef);
      const boot = q("[data-boot]");

      const intro = gsap
        .timeline()
        .from(q("[data-bootlogo]"), { scale: 0.6, opacity: 0, duration: 0.5, ease: "back.out(2)" })
        .from(q("[data-bootline]"), { opacity: 0, x: -10, stagger: 0.18, duration: 0.2 }, "-=.1")
        .to(q("[data-bootbar]"), { scaleX: 1, duration: 1, ease: "power2.inOut" }, "<")
        .to(boot, { yPercent: -100, duration: 0.7, ease: "expo.inOut" }, "+=.15")
        .set(boot, { display: "none" })
        .from(q("[data-menubar]"), { yPercent: -100, duration: 0.5, ease: "power3.out" }, "-=.3")
        .from(q("[data-icon]"), { y: 20, opacity: 0, stagger: 0.05, duration: 0.5, ease: "back.out(2)" }, "<")
        .from(q("[data-widget]"), { y: -20, opacity: 0, stagger: 0.1, duration: 0.6, ease: "power3.out" }, "<")
        .from(q("[data-dockbar]"), { y: 120, duration: 0.7, ease: "expo.out" }, "<")
        .from(q("[data-win]"), { scale: 0.8, opacity: 0, y: 40, stagger: 0.12, duration: 0.7, ease: "expo.out" }, "-=.4")
        .from(q("[data-wordmark]"), { yPercent: 40, opacity: 0, duration: 1.2, ease: "expo.out" }, "<");

      const fallback = setTimeout(() => {
        gsap.set(boot, { display: "none" });
        if (intro.progress() < 1) intro.progress(1);
      }, FALLBACK_MS);

      return () => clearTimeout(fallback);
    },
    { scope: rootRef },
  );
}
