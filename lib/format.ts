/** Replaces `{key}` placeholders in a content string. */
export function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

/** Zero-padded 1-based index: 0 → "01". */
export function ordinal(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
