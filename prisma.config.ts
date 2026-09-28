import "dotenv/config";
import { defineConfig } from "prisma/config";

// The CLI (migrate, db seed, studio) needs a direct/session connection; the app
// itself connects through the pooled DATABASE_URL via the pg driver adapter.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed/seed.mts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
