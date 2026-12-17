/**
 * Displacement-map refraction for "liquid glass" panels, after
 * https://kube.io/blog/liquid-glass-css-svg/.
 *
 * A rounded-rect glass slab is modelled with a convex-squircle bezel. Each
 * pixel in the bezel refracts a straight-down ray (Snell's law, n = 1.5) and
 * stores where it lands as a vector in R/G (128 = no shift). B carries a
 * hairline rim highlight. The map is cut into 9-slice tiles (4 corners + 4 stretchable
 * edges) so a panel can resize without repainting anything.
 */

const GLASS_IOR = 1.5;
const EDGE_TILE_LENGTH = 8;
const NEUTRAL = [128, 128, 0, 255] as const;
const LIGHT = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 };
/**
 * The rim highlight is a hairline in px, independent of bezel width, like light catching a glass edge.
 * It sits just inside the panels' 1px CSS border, which is painted over the backdrop and would hide it.
 */
const RIM_CENTER_PX = 1.5;
const RIM_HALF_WIDTH_PX = 1.25;

/**
 * softness: fraction of the bezel (0–1) over which the shift eases in from zero at the outer edge.
 * rounding: corner contour growth from cornerRounding().
 */
export type GlassSpec = { radius: number; bezel: number; thickness: number; softness: number; rounding: number };

export type GlassTiles = {
  /** Side of each corner tile and thickness of each edge strip, in px. */
  size: number;
  /** feDisplacementMap scale that turns a full-range channel into the largest shift, in px. */
  scale: number;
  corners: { tl: string; tr: string; bl: string; br: string };
  edges: { top: string; bottom: string; left: string; right: string };
};

type Sample = { d: number; nx: number; ny: number };

const squircle = (t: number) => Math.pow(1 - Math.pow(1 - t, 4), 0.25);

/** Lateral shift (px) of a vertical ray entering the bezel at fraction t from the outer edge. */
function refractionShift(t: number, bezel: number, thickness: number): number {
  const dt = 1e-3;
  const t0 = Math.max(0, t - dt);
  const t1 = Math.min(1, t + dt);
  const slope = ((squircle(t1) - squircle(t0)) / (t1 - t0)) * (thickness / bezel);
  const incidence = Math.atan(slope);
  const refracted = Math.asin(Math.sin(incidence) / GLASS_IOR);
  return squircle(t) * thickness * Math.tan(incidence - refracted);
}

/**
 * The physical shift peaks in the outermost pixel or two, while the backdrop just outside is unshifted, so the
 * bend reads as a hard seam however wide the bezel is. Easing it in from zero spreads it into a smooth bulge.
 */
export function edgeEase(t: number, softness: number): number {
  if (softness <= 0) return 1;
  const x = Math.min(1, t / softness);
  return x * x * (3 - 2 * x);
}

const shiftAt = (t: number, spec: GlassSpec) => refractionShift(t, spec.bezel, spec.thickness) * edgeEase(t, spec.softness);

function peakShift(spec: GlassSpec): number {
  let max = 0;
  for (let k = 0; k <= 127; k++) max = Math.max(max, shiftAt(k / 127, spec));
  if (!(max > 0)) throw new RangeError(`liquidGlass: spec produces no refraction ${JSON.stringify(spec)}`);
  return max;
}

/** Factor that brings the eased profile's peak back up to the sharp one's, so softness changes the shape, not the strength. */
export function softnessGain(spec: GlassSpec): number {
  return peakShift({ ...spec, softness: 0 }) / peakShift(spec);
}

/** Below this the solver in cornerSample loses its d² term (it vanishes at 2 − √2 − 1 ≈ −0.586). */
const MIN_ROUNDING = -0.55;

/**
 * How fast the inner contours' corner radius changes with depth: the roundest whose corner tile still fits in
 * half the panel (at most 1), never shrinking that radius to zero within the bezel. −1 is a true distance field,
 * used only where nothing rounder fits.
 */
export function cornerRounding(half: number, radius: number, bezel: number): number {
  const room = (half - radius) / bezel - 1;
  const least = Math.max(MIN_ROUNDING, -radius / bezel);
  if (!(room >= least)) return -1;
  // Eighth steps, so resizing a panel rarely repaints its tiles.
  return Math.min(1, Math.max(least, Math.floor(room * 8) / 8));
}

/** Corner tile side: how far from each side the corner contours stay curved. */
export function cornerExtent(radius: number, bezel: number, rounding: number): number {
  return rounding === -1 ? Math.max(radius, bezel) : radius + (1 + rounding) * bezel;
}

/**
 * Inner depth and outward normal near a corner, in that corner's frame (x, y = distance from its two sides).
 * The contour at depth d is the panel inset by d with corner radius radius + rounding · d. In a true distance
 * field (rounding −1) that radius reaches zero once d passes the panel's own, creasing the rim along the
 * diagonal into a visible wedge; with rounding ≥ 0 every contour stays round, so the bend turns smoothly.
 */
export function cornerSample(x: number, y: number, radius: number, rounding: number): Sample {
  if (rounding === -1) {
    const qx = radius - x;
    const qy = radius - y;
    if (qx > 0 && qy > 0) {
      const len = Math.hypot(qx, qy);
      if (len === 0) return { d: radius, nx: 0, ny: 0 };
      return { d: radius - len, nx: -qx / len, ny: -qy / len };
    }
    return qx > qy ? { d: x, nx: -1, ny: 0 } : { d: y, nx: 0, ny: -1 };
  }
  const k = 1 + rounding;
  const nearest = Math.min(x, y);
  if (Math.max(x, y) >= radius + k * nearest) return x <= y ? { d: x, nx: -1, ny: 0 } : { d: y, nx: 0, ny: -1 };
  // On the arc of contour d: centre radius + k·d from both sides, radius radius + rounding·d. Solve for d.
  const ax = radius - x;
  const ay = radius - y;
  const a = 2 * k * k - rounding * rounding;
  const b = 2 * k * (ax + ay) - 2 * radius * rounding;
  const c = ax * ax + ay * ay - radius * radius;
  const disc = b * b - 4 * a * c;
  // No real root only happens outside the panel, past its rounded corner.
  if (disc < 0) return { d: -1, nx: 0, ny: 0 };
  const d = (-b + Math.sqrt(disc)) / (2 * a);
  const centre = radius + k * d;
  const len = Math.hypot(x - centre, y - centre);
  if (len === 0) return { d, nx: 0, ny: 0 };
  return { d, nx: (x - centre) / len, ny: (y - centre) / len };
}

function paintTile(width: number, height: number, sample: (x: number, y: number) => Sample, spec: GlassSpec, maxShift: number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const o = (j * width + i) * 4;
      const { d, nx, ny } = sample(i + 0.5, j + 0.5);
      if (d < 0 || d >= spec.bezel) {
        data.set(NEUTRAL, o);
        continue;
      }
      const t = d / spec.bezel;
      const m = shiftAt(t, spec) / maxShift;
      const facing = Math.abs(nx * LIGHT.x + ny * LIGHT.y);
      const rim = Math.max(0, 1 - Math.abs(d - RIM_CENTER_PX) / RIM_HALF_WIDTH_PX) * (0.2 + 0.8 * facing * facing);
      // The shift points inward: a convex rim samples the backdrop from deeper inside the panel.
      data[o] = 128 - nx * m * 127;
      data[o + 1] = 128 - ny * m * 127;
      data[o + 2] = rim * 255;
      data[o + 3] = 255;
    }
  }
  return data;
}

function toDataUrl(data: Uint8ClampedArray<ArrayBuffer>, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("liquidGlass: 2D canvas context unavailable");
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
  return canvas.toDataURL("image/png");
}

const cache = new Map<string, GlassTiles>();

export function glassTiles(spec: GlassSpec): GlassTiles {
  const validRounding = spec.rounding === -1 || (spec.rounding >= MIN_ROUNDING && spec.rounding <= 1);
  if (!(spec.bezel > 0 && spec.radius >= 0 && spec.thickness > 0 && spec.softness >= 0 && spec.softness <= 1 && validRounding)) {
    throw new RangeError(`liquidGlass: invalid spec ${JSON.stringify(spec)}`);
  }
  const key = `${spec.radius}:${spec.bezel}:${spec.thickness}:${spec.softness}:${spec.rounding}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const maxShift = peakShift(spec);

  const size = Math.ceil(cornerExtent(spec.radius, spec.bezel, spec.rounding));
  const far = Number.MAX_SAFE_INTEGER;
  const corner = (flipX: boolean, flipY: boolean) =>
    paintTile(
      size,
      size,
      (x, y) => {
        const s = cornerSample(flipX ? size - x : x, flipY ? size - y : y, spec.radius, spec.rounding);
        return { d: s.d, nx: flipX ? -s.nx : s.nx, ny: flipY ? -s.ny : s.ny };
      },
      spec,
      maxShift,
    );
  const strip = (horizontal: boolean, flip: boolean) => {
    const [w, h] = horizontal ? [EDGE_TILE_LENGTH, size] : [size, EDGE_TILE_LENGTH];
    const data = paintTile(
      w,
      h,
      (x, y) => {
        const s = horizontal ? cornerSample(far, flip ? size - y : y, 0, -1) : cornerSample(flip ? size - x : x, far, 0, -1);
        return { d: s.d, nx: flip ? -s.nx : s.nx, ny: flip ? -s.ny : s.ny };
      },
      spec,
      maxShift,
    );
    return toDataUrl(data, w, h);
  };

  const tiles: GlassTiles = {
    size,
    // feDisplacementMap shifts by scale * (channel - 0.5), so a full channel must reach the sharp profile's peak.
    scale: 2 * maxShift * softnessGain(spec),
    corners: {
      tl: toDataUrl(corner(false, false), size, size),
      tr: toDataUrl(corner(true, false), size, size),
      bl: toDataUrl(corner(false, true), size, size),
      br: toDataUrl(corner(true, true), size, size),
    },
    edges: { top: strip(true, false), bottom: strip(true, true), left: strip(false, false), right: strip(false, true) },
  };
  cache.set(key, tiles);
  return tiles;
}
