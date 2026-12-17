/**
 * Portfolio data managed through the CMS (Supabase Postgres via Prisma).
 * These are plain serializable shapes shared by server and client; the
 * server maps Prisma rows onto them in `server/portfolio.ts`.
 */

import type { GlassSettings } from "@/lib/glass";

export interface Fact {
  label: string;
  value: string;
}

export interface Profile {
  name: string;
  firstName: string;
  wordmark: string[];
  role: string;
  location: string;
  city: string;
  timeZone: string;
  timeZoneLabel: string;
  photoUrl: string;
  tagline: string;
  availability: string;
  summary: string;
  bio: string[];
  /** Extra facts only Mau AI uses (services, capabilities). */
  aiNotes: string[];
  facts: Fact[];
  email: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  imageUrl: string;
  github: string;
  demo: string | null;
  description: string;
  tags: string[];
  sortOrder: number;
}

export interface SkillCategory {
  id: string;
  name: string;
  items: string[];
  sortOrder: number;
}

export interface Experience {
  id: string;
  role: string;
  org: string;
  period: string;
  points: string[];
  sortOrder: number;
}

export interface Award {
  id: string;
  title: string;
  org: string;
  date: string;
  imageUrl: string | null;
  href: string | null;
  placeholder: string | null;
  description: string;
  sortOrder: number;
}

export interface Certification {
  id: string;
  title: string;
  short: string;
  badgeUrl: string | null;
  issuer: string;
  description: string;
  href: string;
  sortOrder: number;
}

export interface SocialLink {
  id: string;
  label: string;
  handle: string;
  href: string;
  sortOrder: number;
}

export interface PortfolioContent {
  glass: GlassSettings;
  profile: Profile;
  projects: Project[];
  skills: SkillCategory[];
  experience: Experience[];
  awards: Award[];
  certifications: Certification[];
  socials: SocialLink[];
}
