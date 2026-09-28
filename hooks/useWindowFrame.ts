"use client";

import { useCallback, useRef, useState } from "react";
import { useWindowManager } from "@/context/WindowManagerContext";
import { useLatest } from "@/hooks/useLatest";
import { clamp } from "@/lib/format";
import { Draggable, gsap, useGSAP } from "@/lib/gsap";
import { applyFrameSize } from "@/lib/windows/geometry";
import type { WindowConfig } from "@/types/content";

/**
 * Behaviour of a single window frame: GSAP Draggable on the title bar,
 * launch / nudge / close animations, and double-click maximize.
 * Position and size are remembered in the window manager across reopen.
 */
export function useWindowFrame({ id, resizable }: WindowConfig) {
  const { state, isMobile, geometry, desktopRef, dockItems, focusWindow, closeWindow } = useWindowManager();
  const frameRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Draggable | null>(null);
  const isMobileRef = useLatest(isMobile);

  // Snapshot at mount: how this window was launched and the nudge counter baseline.
  const [launch] = useState(() => state.launches[id]);
  const pulse = state.pulses[id] ?? 0;
  const [initialPulse] = useState(pulse);

  const toggleMaximize = useCallback(() => {
    const el = frameRef.current;
    const desk = desktopRef.current;
    if (!resizable || !el || !desk) return;

    const g = (geometry.current[id] ??= {});
    if (g.size?.max) {
      g.size = g.size.prev ?? null;
      applyFrameSize(el, g.size);
      return;
    }

    const d = desk.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const x = Number(gsap.getProperty(el, "x")) + d.left + 12 - r.left;
    const y = Number(gsap.getProperty(el, "y")) + d.top + 12 - r.top;
    g.size = { w: d.width - 24, h: d.height - (isMobileRef.current ? 24 : 110), max: true, prev: g.size ?? null };
    g.pos = { x, y };
    gsap.set(el, { x, y });
    dragRef.current?.update();
    applyFrameSize(el, g.size);
  }, [id, resizable, geometry, desktopRef, isMobileRef]);

  // Mount: restore geometry, make draggable, play the launch animation.
  useGSAP(
    () => {
      const el = frameRef.current;
      if (!el) return;
      const g = geometry.current[id] ?? {};
      const pos = g.pos ?? { x: 0, y: 0 };
      applyFrameSize(el, g.size);

      dragRef.current = Draggable.create(el, {
        trigger: handleRef.current,
        bounds: desktopRef.current,
        dragClickables: false,
        edgeResistance: 0.8,
        // Stacking is owned by the window manager, not Draggable.
        zIndexBoost: false,
        onPress: () => focusWindow(id),
        onDrag() {
          gsap.to(el, { rotation: clamp(this.deltaX * 0.5, -5, 5), duration: 0.3, overwrite: "auto" });
        },
        onRelease() {
          gsap.to(el, { rotation: 0, duration: 0.6, ease: "elastic.out(1,.4)" });
        },
        onDragEnd() {
          (geometry.current[id] ??= {}).pos = { x: this.x, y: this.y };
        },
        onClick(e: MouseEvent) {
          if (e?.detail === 2) toggleMaximize();
        },
      })[0];

      if (launch) {
        // Zoom out of the icon that launched it, or rise from below when opened programmatically.
        const b = el.getBoundingClientRect();
        const from = launch.rect;
        const dx = from ? from.left + from.width / 2 - (b.left + b.width / 2) : 0;
        const dy = from ? from.top + from.height / 2 - (b.top + b.height / 2) : 40;
        gsap.fromTo(
          el,
          { x: pos.x + dx, y: pos.y + dy, scale: 0.2, opacity: 0 },
          { x: pos.x, y: pos.y, scale: 1, opacity: 1, duration: 0.55, ease: "expo.out" },
        );
      } else {
        gsap.set(el, { x: pos.x, y: pos.y });
      }

      return () => {
        dragRef.current?.kill();
        dragRef.current = null;
      };
    },
    { scope: frameRef },
  );

  // Re-launching an open window gives it a little nudge.
  useGSAP(
    () => {
      if (pulse === initialPulse || !frameRef.current) return;
      gsap.fromTo(frameRef.current, { scale: 0.97 }, { scale: 1, duration: 0.5, ease: "elastic.out(1,.4)" });
    },
    { dependencies: [pulse], scope: frameRef },
  );

  /** Animates the window away, then removes it. `toDock` shrinks it into its dock icon. */
  const requestClose = (toDock: boolean) => {
    const el = frameRef.current;
    const done = () => closeWindow(id);
    if (!el) return done();

    if (toDock && !isMobileRef.current) {
      const b = el.getBoundingClientRect();
      const d = dockItems.current.get(id)?.getBoundingClientRect() ?? {
        left: window.innerWidth / 2,
        top: window.innerHeight,
        width: 0,
        height: 0,
      };
      gsap.to(el, {
        x: `+=${d.left + d.width / 2 - (b.left + b.width / 2)}`,
        y: `+=${d.top + d.height / 2 - (b.top + b.height / 2)}`,
        scale: 0.05,
        opacity: 0,
        duration: 0.5,
        ease: "power3.in",
        onComplete: done,
      });
    } else {
      gsap.to(el, { scale: 0.88, opacity: 0, duration: 0.22, ease: "power2.in", onComplete: done });
    }
  };

  return { frameRef, handleRef, requestClose };
}
