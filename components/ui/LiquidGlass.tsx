"use client";

import { useEffect, useId, useMemo, useState, type RefObject } from "react";
import { glassTiles } from "@/lib/liquidGlass";

type Props = {
  targetRef: RefObject<HTMLElement | null>;
  /** Must match the target's CSS border-radius, in px. */
  radius: number;
  bezel?: number;
  thickness?: number;
  blur?: number;
  saturate?: number;
  /** Rim-highlight opacity, 0–1. */
  specular?: number;
};

type Size = { w: number; h: number };

type UserAgentData = { brands: { brand: string }[] };

/** Only Chromium renders SVG filters inside backdrop-filter; other engines parse url() and show nothing. */
function canRefract(): boolean {
  const ua = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  if (!ua?.brands.some((b) => b.brand === "Chromium")) return false;
  return !window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

/**
 * Swaps the target's backdrop blur for a refracting glass filter in Chromium.
 * Elsewhere it renders nothing and the target keeps its own backdrop-blur classes.
 */
export function LiquidGlass({ targetRef, radius, bezel = 22, thickness = 26, blur = 6, saturate = 1.6, specular = 0.55 }: Props) {
  const id = `liquid-glass-${useId().replace(/[^\w-]/g, "")}`;
  const [size, setSize] = useState<Size | null>(null);
  const active = size !== null;

  useEffect(() => {
    const el = targetRef.current;
    if (!el || !canRefract()) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize[0];
      if (!box) return;
      const w = Math.round(box.inlineSize);
      const h = Math.round(box.blockSize);
      setSize((prev) => (prev?.w === w && prev.h === h ? prev : { w, h }));
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      setSize(null);
    };
  }, [targetRef]);

  useEffect(() => {
    const el = targetRef.current;
    if (!active || !el) return;
    el.style.backdropFilter = `blur(${blur}px) url(#${id})`;
    return () => {
      el.style.backdropFilter = "";
    };
  }, [active, targetRef, blur, id]);

  const half = size ? Math.floor(Math.min(size.w, size.h) / 2) : 0;
  const fitRadius = Math.min(radius, half);
  const fitBezel = Math.min(bezel, half);
  const tiles = useMemo(
    () => (fitBezel > 0 ? glassTiles({ radius: fitRadius, bezel: fitBezel, thickness }) : null),
    [fitRadius, fitBezel, thickness],
  );
  if (!size || !tiles) return null;

  const { w, h } = size;
  const c = tiles.size;
  const midW = Math.max(0, w - 2 * c);
  const midH = Math.max(0, h - 2 * c);
  const slices = [
    { key: "tl", href: tiles.corners.tl, x: 0, y: 0, width: c, height: c },
    { key: "tr", href: tiles.corners.tr, x: w - c, y: 0, width: c, height: c },
    { key: "bl", href: tiles.corners.bl, x: 0, y: h - c, width: c, height: c },
    { key: "br", href: tiles.corners.br, x: w - c, y: h - c, width: c, height: c },
    { key: "top", href: tiles.edges.top, x: c, y: 0, width: midW, height: c },
    { key: "bottom", href: tiles.edges.bottom, x: c, y: h - c, width: midW, height: c },
    { key: "left", href: tiles.edges.left, x: 0, y: c, width: c, height: midH },
    { key: "right", href: tiles.edges.right, x: w - c, y: c, width: c, height: midH },
  ];

  return (
    <svg aria-hidden className="pointer-events-none absolute size-0 overflow-hidden">
      <filter id={id} colorInterpolationFilters="sRGB">
        <feFlood floodColor="rgb(128,128,0)" result="flat" />
        {slices.map(({ key, ...s }) => (
          <feImage key={key} {...s} preserveAspectRatio="none" result={key} />
        ))}
        <feMerge result="map">
          <feMergeNode in="flat" />
          {slices.map((s) => (
            <feMergeNode key={s.key} in={s.key} />
          ))}
        </feMerge>
        <feDisplacementMap in="SourceGraphic" in2="map" scale={tiles.scale} xChannelSelector="R" yChannelSelector="G" result="refracted" />
        <feColorMatrix in="refracted" type="saturate" values={String(saturate)} result="tinted" />
        <feColorMatrix in="map" type="matrix" values={`0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 ${specular} 0 0`} result="rim" />
        <feComposite in="rim" in2="tinted" operator="over" />
      </filter>
    </svg>
  );
}
