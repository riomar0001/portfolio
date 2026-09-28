import type { z } from "zod";
import type { PortfolioContent } from "@/types/portfolio";
import {
  awardSchema,
  certificationSchema,
  experienceSchema,
  profileSchema,
  projectSchema,
  skillCategorySchema,
  socialLinkSchema,
} from "./schemas";

export type FieldType = "text" | "textarea" | "url" | "email" | "number" | "list" | "tags" | "image" | "pairs";

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  /** Image fields: crop aspect ratio (width / height). */
  aspect?: number;
}

const WIDE = 16 / 9;
const SQUARE = 1;

/** Everything the CMS can edit: the list collections plus the profile singleton. */
export type EntityKey = "projects" | "skills" | "experience" | "awards" | "certifications" | "socials" | "profile";
export type CollectionKey = Exclude<EntityKey, "profile">;

export interface EntityDef {
  /** Singular noun for editor titles. */
  item: string;
  fields: FieldDef[];
  schema: z.ZodType;
  /** Storage folder for uploaded images. */
  folder: string;
}

const sortOrder: FieldDef = { name: "sortOrder", label: "Sort order", type: "number", hint: "Lower shows first" };

export const entities: Record<EntityKey, EntityDef> = {
  projects: {
    item: "project",
    folder: "projects",
    schema: projectSchema,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true, hint: "e.g. my-project" },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "imageUrl", label: "Cover image", type: "image", required: true, aspect: WIDE },
      { name: "github", label: "GitHub URL", type: "url", required: true },
      { name: "demo", label: "Live demo URL", type: "url" },
      { name: "tags", label: "Tags", type: "tags", hint: "Comma separated" },
      sortOrder,
    ],
  },
  skills: {
    item: "skill category",
    folder: "skills",
    schema: skillCategorySchema,
    fields: [
      { name: "name", label: "Category", type: "text", required: true },
      { name: "items", label: "Skills", type: "tags", required: true, hint: "Comma separated" },
      sortOrder,
    ],
  },
  experience: {
    item: "experience",
    folder: "experience",
    schema: experienceSchema,
    fields: [
      { name: "role", label: "Role", type: "text", required: true },
      { name: "org", label: "Organisation · location", type: "text", required: true },
      { name: "period", label: "Period", type: "text", required: true, hint: "e.g. Jan 2023 – Present" },
      { name: "points", label: "Highlights", type: "list", required: true, hint: "One per line" },
      sortOrder,
    ],
  },
  awards: {
    item: "award",
    folder: "awards",
    schema: awardSchema,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "org", label: "Organisation / event", type: "text", required: true },
      { name: "date", label: "Date", type: "text", required: true, hint: "e.g. Jun 27, 2026" },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "imageUrl", label: "Photo", type: "image", aspect: WIDE },
      { name: "placeholder", label: "Thumbnail text", type: "text", hint: "Shown when there's no photo (≤ 4 chars)" },
      { name: "href", label: "Link", type: "url" },
      sortOrder,
    ],
  },
  certifications: {
    item: "certification",
    folder: "certifications",
    schema: certificationSchema,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "badgeUrl", label: "Badge", type: "image", aspect: SQUARE },
      { name: "short", label: "Badge text", type: "text", required: true, hint: "≤ 4 chars, shown when there is no badge image" },
      { name: "issuer", label: "Issuer", type: "text", required: true },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "href", label: "Credential URL", type: "url", required: true },
      sortOrder,
    ],
  },
  socials: {
    item: "link",
    folder: "socials",
    schema: socialLinkSchema,
    fields: [
      { name: "label", label: "Label", type: "text", required: true, hint: "e.g. GitHub →" },
      { name: "handle", label: "Handle", type: "text", required: true, hint: "e.g. github.com/you" },
      { name: "href", label: "URL", type: "text", required: true, hint: "https://… or mailto:…" },
      sortOrder,
    ],
  },
  profile: {
    item: "profile",
    folder: "profile",
    schema: profileSchema,
    fields: [
      { name: "name", label: "Full name", type: "text", required: true },
      { name: "firstName", label: "First name", type: "text", required: true },
      { name: "role", label: "Role", type: "text", required: true },
      { name: "photoUrl", label: "Photo", type: "image", required: true, aspect: SQUARE },
      { name: "availability", label: "Availability badge", type: "text", required: true },
      { name: "tagline", label: "Desktop tagline", type: "textarea", required: true },
      { name: "summary", label: "One-line summary", type: "textarea", required: true },
      { name: "bio", label: "Bio", type: "list", required: true, hint: "One paragraph per line" },
      {
        name: "aiNotes",
        label: "Mau AI notes",
        type: "list",
        hint: "Services & capabilities Mau AI can mention — one per line",
      },
      { name: "facts", label: "Facts", type: "pairs", hint: "One per line: Label | Value" },
      { name: "location", label: "Location", type: "text", required: true },
      { name: "city", label: "City", type: "text", required: true },
      { name: "timeZone", label: "Time zone", type: "text", required: true, hint: "IANA, e.g. Asia/Manila" },
      { name: "timeZoneLabel", label: "Time zone label", type: "text", required: true, hint: "e.g. GMT+8" },
      { name: "wordmark", label: "Wallpaper wordmark", type: "list", required: true, hint: "One word per line" },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "ctaLabel", label: "Contact button label", type: "text", required: true },
      { name: "ctaHref", label: "Contact button URL", type: "url", required: true },
    ],
  },
};

export const collectionKeys = ["projects", "skills", "experience", "awards", "certifications", "socials"] as const;
export const entityKeys = [...collectionKeys, "profile"] as const;

/** Where each collection lives in the portfolio payload. */
export const collectionData: Record<CollectionKey, keyof PortfolioContent> = {
  projects: "projects",
  skills: "skills",
  experience: "experience",
  awards: "awards",
  certifications: "certifications",
  socials: "socials",
};
