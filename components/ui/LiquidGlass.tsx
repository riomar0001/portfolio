"use client";

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { useGlass } from "@/context/GlassContext";
import { attachGlassGL, type GlassGLHandle } from "@/lib/glassGL";
import { cornerRounding, glassTiles } from "@/lib/liquidGlass";

type Props = {
  targetRef: RefObject<HTMLElement | null>;
  /** Must match the target's CSS border-radius, in px. */
  radius: number;
  /** Design values for this surface, in px; the admin's glass settings scale bezel, blur and refraction. */
  bezel?: number;
  thickness?: number;
  blur?: number;
};

type Size = { w: number; h: number };

type UserAgentData = { brands: { brand: string }[] };

/** Chrome, Edge, Opera, Samsung Internet… but not iOS browsers, which all run WebKit underneath. */
export function isChromiumUserAgent(ua: string): boolean {
  return /\bChrome\/\d+/.test(ua) && !/\b(CriOS|EdgiOS|FxiOS)\//.test(ua);
}

/**
 * "svg": Chromium renders SVG filters inside backdrop-filter, so the real backdrop bends.
 * "webgl": WebKit and Gecko parse url() there and show nothing, so a WebGL copy of the wallpaper bends instead.
 * Append ?glass=webgl to the URL to force the WebGL path in Chromium for testing.
 */
type Mode = "svg" | "webgl" | "none";

function refractionMode(): Mode {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return "none";
  if (new URLSearchParams(window.location.search).get("glass") === "webgl") return "webgl";
  const data = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  // userAgentData only exists in secure contexts, so a phone opening the dev server over LAN http falls back to the UA string.
  const chromium = data ? data.brands.some((b) => b.brand === "Chromium") : isChromiumUserAgent(navigator.userAgent);
  return chromium ? "svg" : "webgl";
}

/**
 * Adds refracting glass to the target: an SVG backdrop filter in Chromium, a WebGL rim elsewhere.
 * Where neither works the target keeps its own backdrop-blur classes and CSS rim (`glass-rim`).
 */
export function LiquidGlass({ targetRef, radius, bezel: baseBezel = 22, thickness = 26, blur: baseBlur = 6 }: Props) {
  const id = `liquid-glass-${useId().replace(/[^\w-]/g, "")}`;
  const { settings } = useGlass();
  // Session renders client-only, so the mode is known on first render.
  const [mode] = useState(refractionMode);
  const glRef = useRef<GlassGLHandle | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const active = size !== null;
  const bezel = Math.max(1, Math.round((baseBezel * settings.bezel) / 100));
  const blur = (baseBlur * settings.blur) / 100;

  useEffect(() => {
    const el = targetRef.current;
    if (!el || !settings.enabled || mode !== "svg") return;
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
  }, [targetRef, settings.enabled, mode]);

  const refraction = settings.refraction / 100;
  const saturation = settings.saturation / 100;
  const softness = settings.softness / 100;

  useEffect(() => {
    const el = targetRef.current;
    if (!el || !settings.enabled || mode !== "webgl") return;
    const handle = attachGlassGL(el, { radius, bezel, thickness, softness, refraction, saturation, blur });
    glRef.current = handle;
    return () => {
      handle?.destroy();
      glRef.current = null;
    };
    // Options change in place through update() below; only these rebuild the WebGL rim.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetRef, settings.enabled, mode]);

  useEffect(() => {
    glRef.current?.update({ radius, bezel, thickness, softness, refraction, saturation, blur });
  }, [radius, bezel, thickness, softness, refraction, saturation, blur]);

  useEffect(() => {
    const el = targetRef.current;
    if (!active || !el) return;
    el.style.backdropFilter = `blur(${blur}px) url(#${id})`;
    el.dataset.refracting = "";
    return () => {
      el.style.backdropFilter = "";
      delete el.dataset.refracting;
    };
  }, [active, targetRef, blur, id]);

  const half = size ? Math.floor(Math.min(size.w, size.h) / 2) : 0;
  const fitRadius = Math.min(radius, half);
  const fitBezel = Math.min(bezel, half);
  const rounding = fitBezel > 0 ? cornerRounding(half, fitRadius, fitBezel) : -1;
  const tiles = useMemo(
    () => (fitBezel > 0 ? glassTiles({ radius: fitRadius, bezel: fitBezel, thickness, softness, rounding }) : null),
    [fitRadius, fitBezel, thickness, softness, rounding],
  );
  if (!size || !tiles) return null;

  const { w, h } = size;
  const c = tiles.size;
  // A shift past half the panel samples outside its backdrop and smears the edges, so cap it there.
  const scale = Math.min((tiles.scale * settings.refraction) / 100, 2 * half);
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
        <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result="refracted" />
        <feColorMatrix in="refracted" type="saturate" values={String(saturation)} result="tinted" />
        <feColorMatrix in="map" type="matrix" values={`0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 ${settings.highlight / 100} 0 0`} result="rim" />
        <feComposite in="rim" in2="tinted" operator="over" />
      </filter>
    </svg>
  );
}
