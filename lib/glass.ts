import { z } from "zod";

/** Slider bounds for each numeric glass setting. Percentages scale each surface's own design values, except tint, saturation and highlight. */
export const glassRanges = {
  tint: { min: 0, max: 100, step: 1 },
  refraction: { min: 0, max: 600, step: 5 },
  bezel: { min: 25, max: 500, step: 5 },
  softness: { min: 0, max: 100, step: 5 },
  blur: { min: 0, max: 300, step: 5 },
  saturation: { min: 100, max: 250, step: 5 },
  highlight: { min: 0, max: 100, step: 1 },
} as const;

export type GlassRangeKey = keyof typeof glassRanges;

const range = (key: GlassRangeKey) => z.number().int().min(glassRanges[key].min).max(glassRanges[key].max);

export const glassSettingsSchema = z.object({
  enabled: z.boolean(),
  tint: range("tint"),
  refraction: range("refraction"),
  bezel: range("bezel"),
  softness: range("softness"),
  blur: range("blur"),
  saturation: range("saturation"),
  highlight: range("highlight"),
});

export type GlassSettings = z.infer<typeof glassSettingsSchema>;

export const DEFAULT_GLASS: GlassSettings = {
  enabled: true,
  tint: 45,
  refraction: 100,
  bezel: 100,
  softness: 30,
  blur: 100,
  saturation: 160,
  highlight: 55,
};

/** Stored settings from the database. Keys added since the row was saved take their defaults. */
export function parseStoredGlass(raw: unknown): GlassSettings {
  if (raw === null || raw === undefined) return DEFAULT_GLASS;
  if (typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("site_settings.glass is not an object");
  return glassSettingsSchema.parse({ ...DEFAULT_GLASS, ...raw });
}

export function sameGlass(a: GlassSettings, b: GlassSettings): boolean {
  return (Object.keys(a) as (keyof GlassSettings)[]).every((k) => a[k] === b[k]);
}
