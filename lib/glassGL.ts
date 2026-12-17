/**
 * WebGL stand-in for the SVG refraction filter, for engines where backdrop-filter: url() renders
 * nothing (Safari, every iOS browser, Firefox). A page cannot read the pixels behind an element
 * there, so this redraws the wallpaper (gradient, dots, wordmark, orb) into textures and bends that
 * copy inside each panel's curved rim. The panel centre keeps its real frosted backdrop, and the
 * rim fades into it. Windows behind a panel are masked out so its rim never shows wallpaper where
 * a window really is. Desktop icons are not copied, so they do not bend.
 *
 * One WebGL context is shared by every panel (phones allow only a few); each frame it draws a
 * panel and copies the result into that panel's own 2D canvas.
 */

import { cornerRounding, softnessGain } from "@/lib/liquidGlass";

const MAX_DPR = 2;
const MAX_OCCLUDERS = 8;
const TEXTURE_BLUR_PX = 3;
/** Redraw the wallpaper copy once it has been still this long (boot intro, URL bar, resize). */
const SETTLE_MS = 150;
/** Elements that hide the wallpaper even when they are not glass panels themselves (the terminal). */
const OCCLUDER_SELECTOR = "[data-win]";

export type GlassGLOptions = {
  /** CSS border-radius of the panel, px. */
  radius: number;
  bezel: number;
  thickness: number;
  /** Fraction of the bezel (0–1) over which the shift eases in from the outer edge; see edgeEase in liquidGlass.ts. */
  softness: number;
  /** 1 = physically based shift. */
  refraction: number;
  /** 1 = unchanged colour. */
  saturation: number;
  /** Frosting of the real backdrop in the panel centre, px. */
  blur: number;
};

export type GlassGLHandle = { update(options: GlassGLOptions): void; destroy(): void };

type Rgba = [number, number, number, number];

type Panel = {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  options: GlassGLOptions;
  tint: Rgba;
  key: string;
  savedBackdrop: [string, string];
};

type Renderer = {
  glCanvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  uniform: (name: string) => WebGLUniformLocation | null;
  wallTex: WebGLTexture;
  orbTex: WebGLTexture;
  viewport: [number, number];
  orbOrigin: [number, number];
  version: number;
  signature: string;
  changedAt: number;
  stale: boolean;
  raf: number;
};

const VERTEX_SHADER = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// Same physics as lib/liquidGlass.ts (convex squircle bezel, Snell's law with n = 1.5), per pixel.
const FRAGMENT_SHADER = `
precision highp float;
uniform sampler2D uWall;
uniform sampler2D uOrb;
uniform vec2 uViewport;
uniform vec2 uOrbOffset;
uniform vec2 uSize;
uniform vec2 uOrigin;
uniform float uScale;
uniform float uDpr;
uniform float uBufferHeight;
uniform float uRadius;
uniform float uBezel;
uniform float uThickness;
uniform float uSoftness;
uniform float uGain;
uniform float uRounding;
uniform float uRefraction;
uniform float uSaturation;
uniform vec4 uTint;
uniform vec4 uOccluders[${MAX_OCCLUDERS}];
uniform int uOccluderCount;

// Port of cornerSample in liquidGlass.ts: (depth, outward normal) in the corner frame f = distance from both sides.
vec3 cornerSample(vec2 f) {
  if (uRounding < -0.99) {
    vec2 q = uRadius - f;
    if (q.x > 0.0 && q.y > 0.0) {
      float len = length(q);
      return len == 0.0 ? vec3(uRadius, 0.0, 0.0) : vec3(uRadius - len, -q / len);
    }
    return q.x > q.y ? vec3(f.x, -1.0, 0.0) : vec3(f.y, 0.0, -1.0);
  }
  float k = 1.0 + uRounding;
  if (max(f.x, f.y) >= uRadius + k * min(f.x, f.y)) return f.x <= f.y ? vec3(f.x, -1.0, 0.0) : vec3(f.y, 0.0, -1.0);
  vec2 ab = uRadius - f;
  float a = 2.0 * k * k - uRounding * uRounding;
  float b = 2.0 * k * (ab.x + ab.y) - 2.0 * uRadius * uRounding;
  float c = dot(ab, ab) - uRadius * uRadius;
  float disc = b * b - 4.0 * a * c;
  if (disc < 0.0) return vec3(-1.0, 0.0, 0.0);
  float d = (-b + sqrt(disc)) / (2.0 * a);
  vec2 v = f - (uRadius + k * d);
  float len = length(v);
  return len == 0.0 ? vec3(d, 0.0, 0.0) : vec3(d, v / len);
}

float squircle(float t) { return pow(1.0 - pow(1.0 - t, 4.0), 0.25); }

float refractionShift(float t) {
  float t0 = max(0.0, t - 0.001);
  float t1 = min(1.0, t + 0.001);
  float slope = (squircle(t1) - squircle(t0)) / (t1 - t0) * (uThickness / uBezel);
  float incidence = atan(slope);
  float refracted = asin(sin(incidence) / 1.5);
  return squircle(t) * uThickness * tan(incidence - refracted);
}

vec3 wallpaper(vec2 p) {
  vec3 base = texture2D(uWall, p / uViewport).rgb;
  vec4 orb = texture2D(uOrb, (p - uOrbOffset) / uViewport);
  return mix(base, orb.rgb, orb.a);
}

void main() {
  vec2 pos = vec2(gl_FragCoord.x, uBufferHeight - gl_FragCoord.y) / uDpr;
  vec2 hs = uSize * 0.5;
  vec2 p = pos - hs;
  vec3 field = cornerSample(hs - abs(p));
  float d = field.x;
  if (d < 0.0 || d >= uBezel) discard;

  vec2 screen = uOrigin + pos * uScale;
  for (int i = 0; i < ${MAX_OCCLUDERS}; i++) {
    if (i >= uOccluderCount) break;
    vec4 r = uOccluders[i];
    if (screen.x >= r.x && screen.y >= r.y && screen.x <= r.x + r.z && screen.y <= r.y + r.w) discard;
  }

  // The frame's normal points toward its corner; flip it per quadrant into an outward screen direction.
  vec2 n = -field.yz * sign(p);
  float t = d / uBezel;
  float ease = uSoftness > 0.0 ? smoothstep(0.0, uSoftness, t) : 1.0;
  float shift = min(refractionShift(t) * ease * uGain * uRefraction, min(uSize.x, uSize.y) * 0.5);
  vec3 c = wallpaper(uOrigin + (pos - n * shift) * uScale);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSaturation);
  c = mix(c, uTint.rgb, uTint.a);
  float a = 1.0 - smoothstep(0.55, 1.0, t);
  gl_FragColor = vec4(c * a, a);
}
`;

const panels = new Set<Panel>();
let renderer: Renderer | null = null;
let disabled = false;

/** Adds WebGL rim refraction to a positioned element that creates a stacking context. Returns null where WebGL is unavailable. */
export function attachGlassGL(host: HTMLElement, options: GlassGLOptions): GlassGLHandle | null {
  if (disabled) return null;
  if (!renderer) {
    try {
      renderer = createRenderer();
    } catch (err) {
      disabled = true;
      console.warn("[glass] WebGL refraction unavailable, keeping frosted glass:", err);
      return null;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  // z-index -1 paints above the panel's own fill but below its content.
  canvas.style.cssText =
    "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:-1;border-radius:inherit";
  host.prepend(canvas);

  const panel: Panel = {
    host,
    canvas,
    ctx: context2d(canvas),
    options,
    tint: readTint(host),
    key: "",
    savedBackdrop: [host.style.getPropertyValue("backdrop-filter"), host.style.getPropertyValue("-webkit-backdrop-filter")],
  };
  panels.add(panel);
  applyBackdrop(panel);

  let destroyed = false;
  return {
    update(next) {
      if (destroyed) return;
      panel.options = next;
      panel.key = "";
      applyBackdrop(panel);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      detach(panel);
    },
  };
}

function detach(panel: Panel) {
  if (!panels.delete(panel)) return;
  panel.canvas.remove();
  panel.host.style.setProperty("backdrop-filter", panel.savedBackdrop[0]);
  panel.host.style.setProperty("-webkit-backdrop-filter", panel.savedBackdrop[1]);
  if (panels.size === 0) disposeRenderer();
}

function applyBackdrop(panel: Panel) {
  const value = `blur(${panel.options.blur}px) saturate(${panel.options.saturation})`;
  panel.host.style.setProperty("backdrop-filter", value);
  panel.host.style.setProperty("-webkit-backdrop-filter", value);
}

function createRenderer(): Renderer {
  const glCanvas = document.createElement("canvas");
  const gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error("WebGL is not supported");

  const program = gl.createProgram();
  if (!program) throw new Error("createProgram failed");
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`link failed: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const cache = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name) ?? null;
  };
  gl.uniform1i(uniform("uWall"), 0);
  gl.uniform1i(uniform("uOrb"), 1);

  glCanvas.addEventListener("webglcontextlost", () => {
    // disposeRenderer() releases contexts on purpose, which fires this event too.
    if (renderer?.glCanvas !== glCanvas) return;
    // shortcut: no restore path; the panels fall back to frosted glass until the next page load.
    console.warn("[glass] WebGL context lost, falling back to frosted glass");
    disabled = true;
    for (const panel of [...panels]) detach(panel);
  });

  const r: Renderer = {
    glCanvas,
    gl,
    uniform,
    wallTex: createTexture(gl, 0),
    orbTex: createTexture(gl, 1),
    viewport: [1, 1],
    orbOrigin: [0, 0],
    version: 0,
    signature: "",
    changedAt: Number.NEGATIVE_INFINITY,
    stale: true,
    raf: 0,
  };
  r.raf = requestAnimationFrame(frame);
  return r;
}

function disposeRenderer() {
  if (!renderer) return;
  cancelAnimationFrame(renderer.raf);
  // Phones cap live WebGL contexts, so free this one now rather than at garbage collection.
  renderer.gl.getExtension("WEBGL_lose_context")?.loseContext();
  renderer = null;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("createShader failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`shader compile failed: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

function createTexture(gl: WebGLRenderingContext, unit: number): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error("createTexture failed");
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // WebGL 1 only samples non-power-of-two textures with clamped, unmipmapped settings.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  return tex;
}

function frame(now: number) {
  const r = renderer;
  if (!r) return;
  r.raf = requestAnimationFrame(frame);

  const signature = wallpaperSignature();
  if (signature !== r.signature) {
    r.signature = signature;
    r.changedAt = now;
    r.stale = true;
  }
  if (r.stale && now - r.changedAt >= SETTLE_MS) {
    r.stale = false;
    try {
      drawWallpaper(r);
    } catch (err) {
      console.warn("[glass] could not copy the wallpaper, falling back to frosted glass:", err);
      disabled = true;
      for (const panel of [...panels]) detach(panel);
      return;
    }
    for (const panel of panels) panel.tint = readTint(panel.host);
    r.version++;
  }

  const orb = document.querySelector<HTMLElement>("[data-orb]")?.getBoundingClientRect();
  const orbOffset: [number, number] = orb ? [orb.left - r.orbOrigin[0], orb.top - r.orbOrigin[1]] : [0, 0];

  const layers = [...new Set([...panels].map((p) => p.host).concat([...document.querySelectorAll<HTMLElement>(OCCLUDER_SELECTOR)]))].map(
    (el) => ({ el, rect: el.getBoundingClientRect(), z: stackLevel(el) }),
  );

  for (const panel of panels) renderPanel(r, panel, orbOffset, layers);
}

function renderPanel(r: Renderer, panel: Panel, orbOffset: [number, number], layers: { el: HTMLElement; rect: DOMRect; z: number }[]) {
  const { host, canvas, ctx, options } = panel;
  const cw = host.clientWidth;
  const ch = host.clientHeight;
  if (cw === 0 || ch === 0) return;
  const rect = canvas.getBoundingClientRect();
  const self = layers.find((l) => l.el === host);
  const z = self?.z ?? 0;
  const occluders = layers
    .filter((l) => l.el !== host && l.z < z && l.rect.width > 0 && intersects(l.rect, rect))
    .slice(0, MAX_OCCLUDERS)
    .map((l) => l.rect);

  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const key = [
    r.version,
    rect.left.toFixed(1),
    rect.top.toFixed(1),
    rect.width.toFixed(1),
    cw,
    ch,
    dpr,
    orbOffset[0].toFixed(1),
    orbOffset[1].toFixed(1),
    JSON.stringify(options),
    occluders.map((o) => `${o.left.toFixed(0)},${o.top.toFixed(0)},${o.width.toFixed(0)},${o.height.toFixed(0)}`).join(";"),
  ].join("|");
  if (key === panel.key) return;
  panel.key = key;

  const pw = Math.max(1, Math.round(cw * dpr));
  const ph = Math.max(1, Math.round(ch * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const { gl, glCanvas, uniform } = r;
  if (glCanvas.width < pw || glCanvas.height < ph) {
    glCanvas.width = Math.max(glCanvas.width, pw);
    glCanvas.height = Math.max(glCanvas.height, ph);
  }

  const half = Math.min(cw, ch) / 2;
  const flat = new Float32Array(MAX_OCCLUDERS * 4);
  occluders.forEach((o, i) => flat.set([o.left, o.top, o.width, o.height], i * 4));

  gl.viewport(0, 0, pw, ph);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(uniform("uViewport"), r.viewport[0], r.viewport[1]);
  gl.uniform2f(uniform("uOrbOffset"), orbOffset[0], orbOffset[1]);
  gl.uniform2f(uniform("uSize"), cw, ch);
  gl.uniform2f(uniform("uOrigin"), rect.left, rect.top);
  gl.uniform1f(uniform("uScale"), rect.width / cw);
  gl.uniform1f(uniform("uDpr"), dpr);
  gl.uniform1f(uniform("uBufferHeight"), ph);
  const bezel = Math.max(1, Math.min(half, options.bezel));
  const radius = Math.min(half, Math.max(0, options.radius - host.clientLeft));
  const rounding = cornerRounding(half, radius, bezel);
  gl.uniform1f(uniform("uRadius"), radius);
  gl.uniform1f(uniform("uBezel"), bezel);
  gl.uniform1f(uniform("uRounding"), rounding);
  gl.uniform1f(uniform("uThickness"), options.thickness);
  gl.uniform1f(uniform("uSoftness"), options.softness);
  gl.uniform1f(uniform("uGain"), softnessGain({ radius, bezel, thickness: options.thickness, softness: options.softness, rounding }));
  gl.uniform1f(uniform("uRefraction"), options.refraction);
  gl.uniform1f(uniform("uSaturation"), options.saturation);
  gl.uniform4f(uniform("uTint"), ...panel.tint);
  gl.uniform4fv(uniform("uOccluders"), flat);
  gl.uniform1i(uniform("uOccluderCount"), occluders.length);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  ctx.clearRect(0, 0, pw, ph);
  // The GL drawing buffer starts at the bottom-left; the panel's image is its bottom pw × ph corner.
  ctx.drawImage(glCanvas, 0, glCanvas.height - ph, pw, ph, 0, 0, pw, ph);
}

function intersects(a: DOMRect, b: DOMRect) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** z-index of the nearest positioned ancestor that sets one, so windows, widgets and the dock compare. */
function stackLevel(el: HTMLElement): number {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const z = Number.parseInt(getComputedStyle(node).zIndex, 10);
    if (Number.isFinite(z)) return z;
  }
  return 0;
}

function wallpaperSignature(): string {
  const box = (selector: string) => {
    const r = document.querySelector(selector)?.getBoundingClientRect();
    return r ? `${r.left.toFixed(0)},${r.top.toFixed(0)},${r.width.toFixed(0)},${r.height.toFixed(0)}` : "-";
  };
  const root = document.documentElement;
  return [
    window.innerWidth,
    window.innerHeight,
    root.getAttribute("data-theme"),
    root.style.cssText,
    document.fonts.status,
    box("[data-desktop]"),
    box("[data-wordmark]"),
  ].join("|");
}

function drawWallpaper(r: Renderer) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => {
    const value = css.getPropertyValue(name).trim();
    if (!value) throw new Error(`theme token ${name} is not set`);
    return value;
  };

  const wall = sizedCanvas(w, h);
  const ctx = context2d(wall);
  ctx.fillStyle = token("--desk");
  ctx.fillRect(0, 0, w, h);

  const desktop = document.querySelector<HTMLElement>("[data-desktop]")?.getBoundingClientRect();
  if (desktop) {
    fillLinearGradient(ctx, token("--wall"), desktop);
    ctx.fillStyle = token("--wall-dots");
    ctx.beginPath();
    // Matches bg-desktop: one 1px dot centred in every 22px tile.
    for (let y = desktop.top + 11; y < desktop.bottom; y += 22) {
      for (let x = desktop.left + 11; x < desktop.right; x += 22) {
        ctx.moveTo(x + 1.15, y);
        ctx.arc(x, y, 1.15, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  const wordmark = document.querySelector<HTMLElement>("[data-wordmark]");
  if (wordmark) {
    const style = getComputedStyle(wordmark);
    ctx.save();
    ctx.globalAlpha = Number(style.opacity) || 0;
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing;
    ctx.lineWidth = Number.parseFloat(style.getPropertyValue("-webkit-text-stroke-width")) || 1;
    ctx.strokeStyle = token("--wordmark");
    ctx.textBaseline = "middle";
    for (const line of wordmark.querySelectorAll<HTMLElement>(":scope > span")) {
      const box = line.getBoundingClientRect();
      ctx.strokeText(line.textContent ?? "", box.left, box.top + box.height / 2);
    }
    ctx.restore();
  }

  const orbCanvas = sizedCanvas(w, h);
  const orbEl = document.querySelector<HTMLElement>("[data-orb]");
  if (orbEl) {
    const box = orbEl.getBoundingClientRect();
    const octx = context2d(orbCanvas);
    // shortcut: skips the orb's inset shade and border, which barely show through frosted glass.
    octx.beginPath();
    octx.arc(box.left + box.width / 2, box.top + box.height / 2, box.width / 2, 0, Math.PI * 2);
    octx.fillStyle = radialGradient(octx, token("--orb"), box);
    octx.fill();
    r.orbOrigin = [box.left, box.top];
  }

  const { gl } = r;
  upload(gl, r.wallTex, 0, soften(wall));
  upload(gl, r.orbTex, 1, soften(orbCanvas));
  r.viewport = [w, h];
}

function upload(gl: WebGLRenderingContext, tex: WebGLTexture, unit: number, source: HTMLCanvasElement) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}

/** The copy sits behind frosted glass, so blur it; without canvas filters (older Safari), halve it and let sampling smooth it. */
function soften(source: HTMLCanvasElement): HTMLCanvasElement {
  const out = sizedCanvas(source.width, source.height);
  const ctx = context2d(out);
  const blur = `blur(${TEXTURE_BLUR_PX}px)`;
  ctx.filter = blur;
  if (ctx.filter === blur) {
    ctx.drawImage(source, 0, 0);
    return out;
  }
  const small = sizedCanvas(Math.ceil(source.width / 2), Math.ceil(source.height / 2));
  context2d(small).drawImage(source, 0, 0, small.width, small.height);
  return small;
}

type Stop = { color: string; at: number };

/** Splits on commas outside parentheses, so rgba(…) colours stay whole. */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      parts.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}

/** Parses the theme's gradient tokens: `<fn>(<head>, <color> <n>%, …)`. Anything else is rejected. */
export function parseGradient(value: string, fn: "linear-gradient" | "radial-gradient"): { head: string; stops: Stop[] } {
  const v = value.trim();
  if (!v.startsWith(`${fn}(`) || !v.endsWith(")")) throw new Error(`expected ${fn}(…), got "${v}"`);
  const [head = "", ...rest] = splitTopLevel(v.slice(fn.length + 1, -1));
  const stops = rest.map((part) => {
    const m = /^(.*\S)\s+(-?\d*\.?\d+)%$/.exec(part);
    const at = m ? Number(m[2]) / 100 : Number.NaN;
    if (!m?.[1] || !(at >= 0 && at <= 1)) throw new Error(`unsupported gradient stop "${part}"`);
    return { color: m[1], at };
  });
  if (stops.length < 2) throw new Error(`gradient needs two stops: "${v}"`);
  return { head, stops };
}

function fillLinearGradient(ctx: CanvasRenderingContext2D, value: string, box: DOMRect) {
  const { head, stops } = parseGradient(value, "linear-gradient");
  const m = /^(-?\d*\.?\d+)deg$/.exec(head);
  if (!m) throw new Error(`unsupported linear-gradient angle "${head}"`);
  // CSS angles start at "to top" and turn clockwise; the line spans the box's projected length.
  const rad = (Number(m[1]) * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const len = Math.abs(box.width * dx) + Math.abs(box.height * dy);
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
  for (const s of stops) g.addColorStop(s.at, s.color);
  ctx.fillStyle = g;
  ctx.fillRect(box.left, box.top, box.width, box.height);
}

function radialGradient(ctx: CanvasRenderingContext2D, value: string, box: DOMRect): CanvasGradient {
  const { head, stops } = parseGradient(value, "radial-gradient");
  const m = /^circle at (-?\d*\.?\d+)% (-?\d*\.?\d+)%$/.exec(head);
  if (!m) throw new Error(`unsupported radial-gradient shape "${head}"`);
  const cx = box.left + (box.width * Number(m[1])) / 100;
  const cy = box.top + (box.height * Number(m[2])) / 100;
  // CSS circles default to farthest-corner.
  const radius = Math.max(
    Math.hypot(cx - box.left, cy - box.top),
    Math.hypot(cx - box.right, cy - box.top),
    Math.hypot(cx - box.left, cy - box.bottom),
    Math.hypot(cx - box.right, cy - box.bottom),
  );
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  for (const s of stops) g.addColorStop(s.at, s.color);
  return g;
}

let probe: CanvasRenderingContext2D | null = null;

/** The panel's own fill colour, which the rim must carry because its canvas covers that fill. */
function readTint(host: HTMLElement): Rgba {
  probe ??= context2d(sizedCanvas(1, 1), { willReadFrequently: true });
  const color = getComputedStyle(host).backgroundColor;
  const sentinel = "#123456";
  probe.fillStyle = sentinel;
  probe.fillStyle = color;
  if (probe.fillStyle === sentinel) {
    console.warn(`[glass] cannot read panel colour "${color}", rim drawn untinted`);
    return [0, 0, 0, 0];
  }
  probe.clearRect(0, 0, 1, 1);
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255, a / 255];
}

function sizedCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

function context2d(canvas: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", settings);
  if (!ctx) throw new Error("2D canvas context unavailable");
  return ctx;
}
