-- CreateTable
CREATE TABLE "site_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "glass" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);

-- Security: keep settings out of the Supabase Data API; only Prisma's server connection reads them.
ALTER TABLE "site_settings" ENABLE ROW LEVEL SECURITY;
