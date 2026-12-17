import "server-only";
import type { z } from "zod";
import type {
  awardSchema,
  certificationSchema,
  experienceSchema,
  profileSchema,
  projectSchema,
  skillCategorySchema,
  socialLinkSchema,
} from "@/lib/cms/schemas";
import type { CollectionKey } from "@/lib/cms/collections";
import type { GlassSettings } from "@/lib/glass";
import { db } from "../db";

type Data = Record<string, unknown>;

/** Image URLs currently stored on a row, so replaced/deleted files can be cleaned up. */
export async function getEntryImages(key: CollectionKey | "profile", id: string | null): Promise<string[]> {
  const prisma = db();
  switch (key) {
    case "profile": {
      const row = await prisma.profile.findUnique({ where: { id: 1 }, select: { photoUrl: true } });
      return row ? [row.photoUrl] : [];
    }
    case "projects": {
      const row = id ? await prisma.project.findUnique({ where: { id }, select: { imageUrl: true } }) : null;
      return row ? [row.imageUrl] : [];
    }
    case "awards": {
      const row = id ? await prisma.award.findUnique({ where: { id }, select: { imageUrl: true } }) : null;
      return row?.imageUrl ? [row.imageUrl] : [];
    }
    case "certifications": {
      const row = id ? await prisma.certification.findUnique({ where: { id }, select: { badgeUrl: true } }) : null;
      return row?.badgeUrl ? [row.badgeUrl] : [];
    }
    default:
      return [];
  }
}

export async function createEntry(key: CollectionKey, data: Data) {
  const prisma = db();
  switch (key) {
    case "projects":
      return prisma.project.create({ data: data as z.infer<typeof projectSchema> });
    case "skills":
      return prisma.skillCategory.create({ data: data as z.infer<typeof skillCategorySchema> });
    case "experience":
      return prisma.experience.create({ data: data as z.infer<typeof experienceSchema> });
    case "awards":
      return prisma.award.create({ data: data as z.infer<typeof awardSchema> });
    case "certifications":
      return prisma.certification.create({ data: data as z.infer<typeof certificationSchema> });
    case "socials":
      return prisma.socialLink.create({ data: data as z.infer<typeof socialLinkSchema> });
  }
}

export async function updateEntry(key: CollectionKey, id: string, data: Data) {
  const prisma = db();
  switch (key) {
    case "projects":
      return prisma.project.update({ where: { id }, data: data as z.infer<typeof projectSchema> });
    case "skills":
      return prisma.skillCategory.update({ where: { id }, data: data as z.infer<typeof skillCategorySchema> });
    case "experience":
      return prisma.experience.update({ where: { id }, data: data as z.infer<typeof experienceSchema> });
    case "awards":
      return prisma.award.update({ where: { id }, data: data as z.infer<typeof awardSchema> });
    case "certifications":
      return prisma.certification.update({ where: { id }, data: data as z.infer<typeof certificationSchema> });
    case "socials":
      return prisma.socialLink.update({ where: { id }, data: data as z.infer<typeof socialLinkSchema> });
  }
}

export async function deleteEntry(key: CollectionKey, id: string) {
  const prisma = db();
  switch (key) {
    case "projects":
      return prisma.project.delete({ where: { id } });
    case "skills":
      return prisma.skillCategory.delete({ where: { id } });
    case "experience":
      return prisma.experience.delete({ where: { id } });
    case "awards":
      return prisma.award.delete({ where: { id } });
    case "certifications":
      return prisma.certification.delete({ where: { id } });
    case "socials":
      return prisma.socialLink.delete({ where: { id } });
  }
}

export async function saveGlassSettings(glass: GlassSettings) {
  return db().siteSettings.upsert({ where: { id: 1 }, create: { id: 1, glass }, update: { glass } });
}

export async function saveProfile(data: Data) {
  const profile = data as z.infer<typeof profileSchema>;
  return db().profile.upsert({ where: { id: 1 }, create: { id: 1, ...profile }, update: profile });
}
