import "server-only";
import type { AuthEventType, ChatOutcome } from "@/generated/prisma/client";
import { db } from "./db";
import { type ClientInfo, logColumns } from "./request-info";

const RETENTION_DAYS = Math.max(1, Number(process.env.LOG_RETENTION_DAYS) || 90);

/** Deletes log rows past the retention window. Cheap enough to run opportunistically. */
export async function purgeOldLogs() {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000);
  const prisma = db();
  await Promise.all([
    prisma.visit.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.chatLog.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.authEvent.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 2 * 86_400_000) } } }),
  ]);
}

export async function recordVisit(info: ClientInfo, visit: { path: string; referrer: string | null }) {
  const row = await db().visit.create({
    data: { ...logColumns(info), userAgent: info.userAgent, path: visit.path, referrer: visit.referrer },
    select: { id: true },
  });
  // ~2% of visits also sweep expired logs.
  if (Math.random() < 0.02) await purgeOldLogs().catch((err) => console.error("[activity] purge failed", err));
  return row.id;
}

export async function recordAppOpen(visitId: string, app: string) {
  const prisma = db();
  await prisma.$transaction([
    prisma.visitEvent.create({ data: { visitId, app } }),
    prisma.visit.update({ where: { id: visitId }, data: { lastSeenAt: new Date() } }),
  ]);
}

export async function recordChat(
  info: ClientInfo,
  chat: {
    sessionId: string;
    visitId: string | null;
    question: string;
    reply: string;
    outcome: ChatOutcome;
    openWindow?: string | null;
    latencyMs?: number;
  },
) {
  const prisma = db();
  // Only link to a visit that really exists (the id comes from the browser).
  const visitId =
    chat.visitId && (await prisma.visit.count({ where: { id: chat.visitId } })) ? chat.visitId : null;
  await prisma.chatLog.create({
    data: {
      ...logColumns(info),
      sessionId: chat.sessionId,
      visitId,
      question: chat.question.slice(0, 2000),
      reply: chat.reply.slice(0, 2000),
      outcome: chat.outcome,
      openWindow: chat.openWindow ?? null,
      latencyMs: chat.latencyMs,
    },
  });
}

export async function recordAuthEvent(info: ClientInfo, type: AuthEventType, email: string | null, reason?: string) {
  await db().authEvent.create({
    data: { ...logColumns(info), type, email: email?.slice(0, 200) ?? null, reason: reason?.slice(0, 200) },
  });
}
