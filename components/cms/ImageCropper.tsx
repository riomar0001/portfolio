"use client";

/* eslint-disable @next/next/no-img-element -- the cropper needs the raw <img> for canvas export */
import { type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { cms } from "@/lib/content";
import { clamp } from "@/lib/format";
import { Draggable, gsap } from "@/lib/gsap";

/** Distance (px) at which the image snaps to the frame's centre lines. */
const SNAP = 10;
const MAX_ZOOM = 4;

export interface CropperHandle {
  /** The framed crop as an image blob, or null if the user hasn't changed anything. */
  export: () => Promise<Blob | null>;
}

interface ImageCropperProps {
  ref?: Ref<CropperHandle>;
  src: string;
  /** width / height */
  aspect: number;
  /** Treat as changed even before the user touches it (a freshly picked file). */
  fresh: boolean;
}

interface Geometry {
  fw: number; // frame size
  fh: number;
  nw: number; // natural image size
  nh: number;
  base: number; // "cover" scale
}

/**
 * Fixed-aspect crop frame. Drag to pan (GSAP Draggable, bounded so the image
 * always covers the frame, snapping to the horizontal/vertical centre), zoom
 * with the slider, wheel, pinch, or +/−; arrow keys nudge.
 */
export function ImageCropper({ ref, src, aspect, fresh }: ImageCropperProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const guideX = useRef<HTMLDivElement>(null);
  const guideY = useRef<HTMLDivElement>(null);
  const geo = useRef<Geometry | null>(null);
  const drag = useRef<Draggable | null>(null);
  const touched = useRef(fresh);
  const zoomRef = useRef(1);
  const [zoom, setZoom] = useState(1);
  const [ready, setReady] = useState(false);

  const scale = () => (geo.current ? geo.current.base * zoomRef.current : 1);

  /** Position that centres the image at scale `s`. */
  const centre = (s: number) => {
    const g = geo.current!;
    return { x: (g.fw - g.nw * s) / 2, y: (g.fh - g.nh * s) / 2 };
  };
  const bounds = (s: number) => {
    const g = geo.current!;
    return { minX: g.fw - g.nw * s, maxX: 0, minY: g.fh - g.nh * s, maxY: 0 };
  };

  const showGuides = (x: number, y: number) => {
    const c = centre(scale());
    if (guideX.current) guideX.current.style.opacity = Math.abs(x - c.x) < 0.5 ? "1" : "0";
    if (guideY.current) guideY.current.style.opacity = Math.abs(y - c.y) < 0.5 ? "1" : "0";
  };
  const hideGuides = () => {
    if (guideX.current) guideX.current.style.opacity = "0";
    if (guideY.current) guideY.current.style.opacity = "0";
  };

  /** Move to (x, y) at the current zoom, clamped so the frame stays covered. */
  const place = useCallback((x: number, y: number, animate = false) => {
    const img = imgRef.current;
    if (!img || !geo.current) return;
    const s = geo.current.base * zoomRef.current;
    const b = { minX: geo.current.fw - geo.current.nw * s, minY: geo.current.fh - geo.current.nh * s };
    const vars = { x: clamp(x, b.minX, 0), y: clamp(y, b.minY, 0), scale: s };
    if (animate) gsap.to(img, { ...vars, duration: 0.25, ease: "power2.out", overwrite: "auto" });
    else gsap.set(img, vars);
    drag.current?.applyBounds({ minX: b.minX, maxX: 0, minY: b.minY, maxY: 0 });
  }, []);

  /** Zoom keeping the frame centre fixed. */
  const zoomTo = useCallback(
    (next: number) => {
      const img = imgRef.current;
      const g = geo.current;
      if (!img || !g) return;
      const z = clamp(next, 1, MAX_ZOOM);
      const s1 = g.base * zoomRef.current;
      const s2 = g.base * z;
      const x = Number(gsap.getProperty(img, "x"));
      const y = Number(gsap.getProperty(img, "y"));
      zoomRef.current = z;
      setZoom(z);
      touched.current = true;
      place(g.fw / 2 - (g.fw / 2 - x) * (s2 / s1), g.fh / 2 - (g.fh / 2 - y) * (s2 / s1));
    },
    [place],
  );

  // Measure the frame + image, centre it, and wire up Draggable.
  const setup = useCallback(() => {
    const frame = frameRef.current;
    const img = imgRef.current;
    if (!frame || !img || !img.naturalWidth) return;
    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    geo.current = {
      fw,
      fh,
      nw: img.naturalWidth,
      nh: img.naturalHeight,
      base: Math.max(fw / img.naturalWidth, fh / img.naturalHeight),
    };
    const s = scale();
    const c = centre(s);
    gsap.set(img, { transformOrigin: "0 0", x: c.x, y: c.y, scale: s });

    drag.current?.kill();
    drag.current = Draggable.create(img, {
      type: "x,y",
      bounds: bounds(s),
      edgeResistance: 1, // hard edges: the frame must always stay covered
      zIndexBoost: false,
      liveSnap: {
        x: (v: number) => (Math.abs(v - centre(scale()).x) < SNAP ? centre(scale()).x : v),
        y: (v: number) => (Math.abs(v - centre(scale()).y) < SNAP ? centre(scale()).y : v),
      },
      onPress: () => {
        touched.current = true;
      },
      onDrag() {
        showGuides(this.x, this.y);
      },
      onRelease: hideGuides,
    })[0];
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- helpers only read refs
  }, []);

  // Re-measure when the frame resizes (window resize / maximise).
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const ro = new ResizeObserver(() => setup());
    ro.observe(frame);
    return () => {
      ro.disconnect();
      drag.current?.kill();
      drag.current = null;
    };
  }, [setup]);

  // Wheel + pinch zoom (native listeners: wheel must be non-passive to stop page scroll).
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo(zoomRef.current * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    let pinch: { dist: number; zoom: number } | null = null;
    const distance = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinch = { dist: distance(e.touches), zoom: zoomRef.current };
        drag.current?.disable();
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        zoomTo(pinch.zoom * (distance(e.touches) / pinch.dist));
      }
    };
    const onTouchEnd = () => {
      if (pinch) drag.current?.enable();
      pinch = null;
    };
    frame.addEventListener("wheel", onWheel, { passive: false });
    frame.addEventListener("touchstart", onTouchStart, { passive: true });
    frame.addEventListener("touchmove", onTouchMove, { passive: false });
    frame.addEventListener("touchend", onTouchEnd);
    return () => {
      frame.removeEventListener("wheel", onWheel);
      frame.removeEventListener("touchstart", onTouchStart);
      frame.removeEventListener("touchmove", onTouchMove);
      frame.removeEventListener("touchend", onTouchEnd);
    };
  }, [zoomTo]);

  const recentre = () => {
    touched.current = true;
    const c = centre(scale());
    place(c.x, c.y, true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const img = imgRef.current;
    if (!img || !geo.current) return;
    const step = e.shiftKey ? 20 : 4;
    const x = Number(gsap.getProperty(img, "x"));
    const y = Number(gsap.getProperty(img, "y"));
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      touched.current = true;
      place(x + moves[e.key][0], y + moves[e.key][1]);
    } else if (e.key === "+" || e.key === "=") zoomTo(zoomRef.current * 1.1);
    else if (e.key === "-") zoomTo(zoomRef.current / 1.1);
    else if (e.key.toLowerCase() === "c") recentre();
  };

  useImperativeHandle(ref, () => ({
    export: async () => {
      const img = imgRef.current;
      const g = geo.current;
      if (!touched.current || !img || !g) return null;
      const s = scale();
      const x = Number(gsap.getProperty(img, "x"));
      const y = Number(gsap.getProperty(img, "y"));
      const outW = aspect >= 1 ? 1600 : Math.round(1600 * aspect);
      const outH = Math.round(outW / aspect);
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, -x / s, -y / s, g.fw / s, g.fh / s, 0, 0, outW, outH);
      const encode = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.9));
      // WebP where supported (keeps transparency for badges); JPEG otherwise.
      const webp = await encode("image/webp");
      return webp?.type === "image/webp" ? webp : encode("image/jpeg");
    },
  }));

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={frameRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        aria-label={cms.cropper.frameLabel}
        className="relative w-full cursor-grab touch-none overflow-hidden rounded-xl border border-white/80 bg-[repeating-conic-gradient(#dbe9f3_0_25%,#f4f9fc_0_50%)] bg-[length:16px_16px] outline-none select-none focus-visible:ring-2 focus-visible:ring-azure active:cursor-grabbing"
        style={{ aspectRatio: String(aspect), maxWidth: aspect < 1.2 ? 320 : undefined }}
      >
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          crossOrigin={src.startsWith("blob:") ? undefined : "anonymous"}
          onLoad={setup}
          className="absolute top-0 left-0 max-w-none origin-top-left"
          style={{ opacity: ready ? 1 : 0 }}
        />
        {/* Rule of thirds */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-40">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="border-[0.5px] border-white/70" />
          ))}
        </div>
        {/* Centre guides, lit while snapped */}
        <div ref={guideX} className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-azure opacity-0 transition-opacity" />
        <div ref={guideY} className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-azure opacity-0 transition-opacity" />
      </div>

      <div className="mono flex flex-wrap items-center gap-2 text-[11px]">
        <button type="button" onClick={() => zoomTo(zoomRef.current / 1.2)} className={toolButton} aria-label={cms.cropper.zoomOut}>
          −
        </button>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => zoomTo(Number(e.target.value))}
          aria-label={cms.cropper.zoom}
          className="h-1 min-w-24 flex-1 cursor-pointer accent-azure"
        />
        <button type="button" onClick={() => zoomTo(zoomRef.current * 1.2)} className={toolButton} aria-label={cms.cropper.zoomIn}>
          +
        </button>
        <span className="w-10 text-right tabular-nums text-ink-muted">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={recentre} className={toolButton}>
          {cms.cropper.centre}
        </button>
      </div>
    </div>
  );
}

const toolButton = "cursor-pointer rounded-md border border-ink/15 bg-white/80 px-2 py-0.5 hover:bg-white";
