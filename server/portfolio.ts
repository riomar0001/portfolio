import "server-only";
import { unstable_cache } from "next/cache";
import { parseStoredGlass } from "@/lib/glass";
import type { Fact, PortfolioContent } from "@/types/portfolio";
import { db } from "./db";

/** Cache tag for everything the CMS edits. */
export const PORTFOLIO_TAG = "portfolio";

// Timestamps are omitted so the payload is plain, serializable data for the client.
const listQuery = {
  orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
  omit: { createdAt: true as const, updatedAt: true as const },
};

async function loadPortfolio(): Promise<PortfolioContent> {
  const prisma = db();
  const [profile, projects, skills, experience, awards, certifications, socials, settings] = await Promise.all([
    prisma.profile.findUnique({ where: { id: 1 }, omit: { id: true, updatedAt: true } }),
    prisma.project.findMany(listQuery),
    prisma.skillCategory.findMany(listQuery),
    prisma.experience.findMany(listQuery),
    prisma.award.findMany(listQuery),
    prisma.certification.findMany(listQuery),
    prisma.socialLink.findMany(listQuery),
    prisma.siteSettings.findUnique({ where: { id: 1 }, select: { glass: true } }),
  ]);
  if (!profile) throw new Error("Profile row is missing — run `npm run db:seed`.");

  const { facts, ...profileFields } = profile;

  return {
    profile: {
      ...profileFields,
      // List columns added by later migrations may be missing on rows from older clients.
      bio: profileFields.bio ?? [],
      wordmark: profileFields.wordmark ?? [],
      aiNotes: profileFields.aiNotes ?? [],
      facts: (facts as unknown as Fact[]) ?? [],
    },
    projects,
    skills,
    experience,
    awards,
    certifications,
    socials,
    glass: parseStoredGlass(settings?.glass),
  };
}

/**
 * Portfolio content, cached across requests and invalidated by CMS writes.
 * Bump the key version when the payload shape changes so older cache entries are never reused.
 */
export const getPortfolio = unstable_cache(loadPortfolio, ["portfolio-content", "v4"], {
  tags: [PORTFOLIO_TAG],
  revalidate: 3600,
});
