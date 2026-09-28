-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('desktop', 'mobile', 'tablet', 'other');

-- CreateEnum
CREATE TYPE "ChatOutcome" AS ENUM ('answered', 'injection', 'unsafe_input', 'unsafe_output', 'leak', 'off_topic', 'too_long', 'rate_limited', 'error');

-- CreateEnum
CREATE TYPE "AuthEventType" AS ENUM ('login', 'login_failed', 'logout', 'password_changed', 'password_change_failed');

-- CreateTable
CREATE TABLE "visits" (
    "id" UUID NOT NULL,
    "ip" TEXT NOT NULL,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "device" "DeviceType" NOT NULL DEFAULT 'desktop',
    "user_agent" TEXT,
    "referrer" TEXT,
    "path" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_events" (
    "id" SERIAL NOT NULL,
    "visit_id" UUID NOT NULL,
    "app" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_logs" (
    "id" SERIAL NOT NULL,
    "visit_id" UUID,
    "ip" TEXT NOT NULL,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "device" "DeviceType" NOT NULL DEFAULT 'desktop',
    "question" TEXT NOT NULL,
    "reply" TEXT NOT NULL,
    "outcome" "ChatOutcome" NOT NULL,
    "open_window" TEXT,
    "latency_ms" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_events" (
    "id" SERIAL NOT NULL,
    "type" "AuthEventType" NOT NULL,
    "email" TEXT,
    "reason" TEXT,
    "ip" TEXT NOT NULL,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "device" "DeviceType" NOT NULL DEFAULT 'desktop',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visits_created_at_idx" ON "visits"("created_at");

-- CreateIndex
CREATE INDEX "visits_ip_idx" ON "visits"("ip");

-- CreateIndex
CREATE INDEX "visit_events_visit_id_idx" ON "visit_events"("visit_id");

-- CreateIndex
CREATE INDEX "visit_events_created_at_app_idx" ON "visit_events"("created_at", "app");

-- CreateIndex
CREATE INDEX "chat_logs_created_at_idx" ON "chat_logs"("created_at");

-- CreateIndex
CREATE INDEX "chat_logs_outcome_idx" ON "chat_logs"("outcome");

-- CreateIndex
CREATE INDEX "auth_events_created_at_idx" ON "auth_events"("created_at");

-- AddForeignKey
ALTER TABLE "visit_events" ADD CONSTRAINT "visit_events_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_logs" ADD CONSTRAINT "chat_logs_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Security: logs hold visitor IPs and messages — keep them out of the Supabase Data API.
ALTER TABLE "visits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "visit_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "chat_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_events" ENABLE ROW LEVEL SECURITY;
