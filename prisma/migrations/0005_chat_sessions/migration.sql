-- Group chat exchanges into sessions (one chat thread per page load).

-- AlterTable: add nullable first so existing rows can be backfilled.
ALTER TABLE "chat_logs" ADD COLUMN "session_id" UUID;

-- Backfill: exchanges from the same visit form one session; unlinked rows become their own session.
UPDATE "chat_logs" SET "session_id" = COALESCE("visit_id", gen_random_uuid()) WHERE "session_id" IS NULL;

ALTER TABLE "chat_logs" ALTER COLUMN "session_id" SET NOT NULL;

-- CreateIndex
CREATE INDEX "chat_logs_session_id_created_at_idx" ON "chat_logs"("session_id", "created_at");
