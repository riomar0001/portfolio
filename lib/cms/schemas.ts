import { z } from "zod";

const text = (max: number) => z.string().trim().min(1, "Required").max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable();

/** http(s) only — rejects javascript:, data: and friends. */
const httpUrl = z
  .string()
  .trim()
  .max(500)
  .url("Must be a valid URL")
  .refine((v) => /^https?:\/\//i.test(v), "Must start with http:// or https://");

const optionalHttpUrl = z
  .union([httpUrl, z.literal("")])
  .transform((v) => v || null)
  .nullable();

/** Image fields hold an http(s) URL (Supabase Storage after upload). */
const imageUrl = httpUrl;
const optionalImageUrl = optionalHttpUrl;

const linkHref = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^(https?:\/\/|mailto:)/i.test(v), "Must be an http(s) or mailto: link");

const list = (itemMax: number, maxItems: number) => z.array(text(itemMax)).max(maxItems);
const sortOrder = z.coerce.number().int().min(0).max(9999).default(0);

export const projectSchema = z.object({
  title: text(160),
  slug: text(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only"),
  description: text(2000),
  imageUrl,
  github: httpUrl,
  demo: optionalHttpUrl,
  tags: list(40, 20),
  sortOrder,
});

export const skillCategorySchema = z.object({
  name: text(60),
  items: list(80, 40).min(1, "Add at least one skill"),
  sortOrder,
});

export const experienceSchema = z.object({
  role: text(120),
  org: text(160),
  period: text(60),
  points: list(600, 10).min(1, "Add at least one point"),
  sortOrder,
});

export const awardSchema = z.object({
  title: text(200),
  org: text(200),
  date: text(40),
  imageUrl: optionalImageUrl,
  href: optionalHttpUrl,
  placeholder: optionalText(4),
  description: text(1000),
  sortOrder,
});

export const certificationSchema = z.object({
  title: text(160),
  short: text(4),
  badgeUrl: optionalImageUrl,
  issuer: text(120),
  description: text(600),
  href: httpUrl,
  sortOrder,
});

export const socialLinkSchema = z.object({
  label: text(40),
  handle: text(120),
  href: linkHref,
  sortOrder,
});

export const profileSchema = z.object({
  name: text(120),
  firstName: text(60),
  wordmark: list(20, 3).min(1),
  role: text(120),
  location: text(120),
  city: text(80),
  timeZone: text(60).refine((tz) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown IANA time zone"),
  timeZoneLabel: text(20),
  photoUrl: imageUrl,
  tagline: text(300),
  availability: text(80),
  summary: text(400),
  bio: list(1200, 8).min(1),
  aiNotes: list(600, 20),
  facts: z.array(z.object({ label: text(40), value: text(80) })).max(6),
  email: z.string().trim().email().max(200),
  ctaLabel: text(60),
  ctaHref: httpUrl,
});
