/**
 * Seeds Supabase with the original portfolio content.
 *   npm run db:seed
 * - creates the public Storage bucket and uploads the images in ./images
 * - fills each table only when it is empty, so re-running never clobbers CMS edits
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "../../generated/prisma/client";
import data from "./data.json" with { type: "json" };

const here = path.dirname(fileURLToPath(import.meta.url));

function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
}

const bucket = env("SUPABASE_STORAGE_BUCKET", "portfolio-assets");
const supabase = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false },
});
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env("DIRECT_URL", process.env.DATABASE_URL) }) });

async function ensureBucket() {
  const { data: existing } = await supabase.storage.getBucket(bucket);
  if (existing) return;
  const { error } = await supabase.storage.createBucket(bucket, {
    public: true,
    fileSizeLimit: 4 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
  });
  if (error) throw new Error(`Could not create bucket "${bucket}": ${error.message}`);
  console.log(`✓ created public bucket "${bucket}"`);
}

/** Uploads `images/<rel>` to `seed/<rel>` (idempotent) and returns its public URL. */
async function upload(rel: string | null): Promise<string | null> {
  if (!rel) return null;
  const bytes = await readFile(path.join(here, rel));
  const key = `seed/${rel.replace(/^images\//, "")}`;
  const { error } = await supabase.storage.from(bucket).upload(key, bytes, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) throw new Error(`Upload ${key} failed: ${error.message}`);
  return supabase.storage.from(bucket).getPublicUrl(key).data.publicUrl;
}

async function main() {
  await ensureBucket();

  if (!(await prisma.profile.findUnique({ where: { id: 1 } }))) {
    const { photo, ...profile } = data.profile;
    await prisma.profile.create({ data: { id: 1, ...profile, photoUrl: (await upload(photo))! } });
    console.log("✓ profile");
  }

  if ((await prisma.project.count()) === 0) {
    for (const [i, { image, ...p }] of data.projects.entries()) {
      await prisma.project.create({ data: { ...p, imageUrl: (await upload(image))!, sortOrder: i } });
    }
    console.log(`✓ ${data.projects.length} projects`);
  }

  if ((await prisma.skillCategory.count()) === 0) {
    await prisma.skillCategory.createMany({ data: data.skillCategories.map((s, i) => ({ ...s, sortOrder: i })) });
    console.log(`✓ ${data.skillCategories.length} skill categories`);
  }

  if ((await prisma.experience.count()) === 0) {
    await prisma.experience.createMany({ data: data.experiences.map((e, i) => ({ ...e, sortOrder: i })) });
    console.log(`✓ ${data.experiences.length} experiences`);
  }

  if ((await prisma.award.count()) === 0) {
    for (const [i, { image, ...a }] of data.awards.entries()) {
      await prisma.award.create({ data: { ...a, imageUrl: await upload(image), sortOrder: i } });
    }
    console.log(`✓ ${data.awards.length} awards`);
  }

  if ((await prisma.certification.count()) === 0) {
    await prisma.certification.createMany({ data: data.certifications.map((c, i) => ({ ...c, sortOrder: i })) });
    console.log(`✓ ${data.certifications.length} certifications`);
  }

  if ((await prisma.socialLink.count()) === 0) {
    await prisma.socialLink.createMany({ data: data.socialLinks.map((s, i) => ({ ...s, sortOrder: i })) });
    console.log(`✓ ${data.socialLinks.length} social links`);
  }
}

main()
  .then(() => console.log("Seed complete."))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
