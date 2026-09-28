import "server-only";
import type { AuthRow, ChatSessionRow, Count, Overview, Page, VisitRow } from "@/types/activity";
import { db } from "./db";

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

/** Sorts group-by results into a top-N list, labelling nulls. */
function top<T extends { _count: { _all: number } }>(groups: T[], key: keyof T, n = 6, unknown = "Unknown"): Count[] {
  return groups
    .map((g) => ({ label: (g[key] as string | null) ?? unknown, count: g._count._all }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

export async function getOverview(timeZone: string): Promise<Overview> {
  const prisma = db();
  const since30 = { createdAt: { gte: ago(30) } };

  const [
    visits24h,
    visits7d,
    visits30d,
    unique,
    appOpens30d,
    chatSessions,
    chats30d,
    blockedChats30d,
    failedLogins7d,
    daily,
    countries,
    browsers,
    os,
    devices,
    apps,
    outcomes,
  ] = await Promise.all([
    prisma.visit.count({ where: { createdAt: { gte: ago(1) } } }),
    prisma.visit.count({ where: { createdAt: { gte: ago(7) } } }),
    prisma.visit.count({ where: since30 }),
    prisma.$queryRaw<{ n: number }[]>`SELECT count(DISTINCT ip)::int AS n FROM visits WHERE created_at >= ${ago(30)}`,
    prisma.visitEvent.count({ where: since30 }),
    prisma.$queryRaw<{ n: number }[]>`SELECT count(DISTINCT session_id)::int AS n FROM chat_logs WHERE created_at >= ${ago(30)}`,
    prisma.chatLog.count({ where: since30 }),
    prisma.chatLog.count({ where: { ...since30, outcome: { notIn: ["answered", "off_topic"] } } }),
    prisma.authEvent.count({ where: { createdAt: { gte: ago(7) }, type: "login_failed" } }),
    // Timestamps are stored as UTC; bucket them by the profile's local day.
    prisma.$queryRaw<{ day: string; visits: number; chats: number }[]>`
      WITH days AS (
        SELECT generate_series(
          (now() AT TIME ZONE ${timeZone})::date - 13,
          (now() AT TIME ZONE ${timeZone})::date,
          interval '1 day'
        )::date AS d
      )
      SELECT to_char(d, 'YYYY-MM-DD') AS day,
        (SELECT count(*) FROM visits v
           WHERE (v.created_at AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})::date = d)::int AS visits,
        (SELECT count(*) FROM chat_logs c
           WHERE (c.created_at AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})::date = d)::int AS chats
      FROM days ORDER BY d`,
    prisma.visit.groupBy({ by: ["country"], where: since30, _count: { _all: true } }),
    prisma.visit.groupBy({ by: ["browser"], where: since30, _count: { _all: true } }),
    prisma.visit.groupBy({ by: ["os"], where: since30, _count: { _all: true } }),
    prisma.visit.groupBy({ by: ["device"], where: since30, _count: { _all: true } }),
    prisma.visitEvent.groupBy({ by: ["app"], where: since30, _count: { _all: true } }),
    prisma.chatLog.groupBy({ by: ["outcome"], where: since30, _count: { _all: true } }),
  ]);

  return {
    totals: {
      visits24h,
      visits7d,
      visits30d,
      uniqueVisitors30d: unique[0]?.n ?? 0,
      appOpens30d,
      chatSessions30d: chatSessions[0]?.n ?? 0,
      chats30d,
      blockedChats30d,
      failedLogins7d,
    },
    daily,
    countries: top(countries, "country"),
    browsers: top(browsers, "browser"),
    os: top(os, "os"),
    devices: top(devices, "device"),
    apps: top(apps, "app", 12),
    outcomes: top(outcomes, "outcome", 12),
    retentionDays: Math.max(1, Number(process.env.LOG_RETENTION_DAYS) || 90),
  };
}

const iso = (d: Date) => d.toISOString();

/** Logs are paged 10 rows at a time, newest first. */
export const PAGE_SIZE = 10;
const offset = (page: number) => ({ skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
const BLOCKED = new Set(["injection", "unsafe_input", "unsafe_output", "leak", "too_long", "error"]);

export async function listVisits(page: number): Promise<Page<VisitRow>> {
  const prisma = db();
  const [rows, total] = await Promise.all([
    prisma.visit.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...offset(page),
      omit: { userAgent: true },
      include: { events: { select: { app: true }, orderBy: { createdAt: "asc" }, take: 50 } },
    }),
    prisma.visit.count(),
  ]);
  return {
    rows: rows.map(({ events, createdAt, lastSeenAt, ...v }) => ({
      ...v,
      createdAt: iso(createdAt),
      lastSeenAt: iso(lastSeenAt),
      apps: events.map((e) => e.app),
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
  };
}

/** Chat sessions (one thread per page load), most recently active first, each with its transcript. */
export async function listChatSessions(page: number): Promise<Page<ChatSessionRow>> {
  const prisma = db();
  const [groups, totals] = await Promise.all([
    prisma.chatLog.groupBy({
      by: ["sessionId"],
      _min: { createdAt: true },
      _max: { createdAt: true },
      orderBy: { _max: { createdAt: "desc" } },
      ...offset(page),
    }),
    prisma.$queryRaw<{ n: number }[]>`SELECT count(DISTINCT session_id)::int AS n FROM chat_logs`,
  ]);

  const logs = await prisma.chatLog.findMany({
    where: { sessionId: { in: groups.map((g) => g.sessionId) } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const bySession = Map.groupBy(logs, (l) => l.sessionId);

  const rows = groups.map((g): ChatSessionRow => {
    const exchanges = bySession.get(g.sessionId) ?? [];
    // Client details come from the session's first exchange.
    const { ip, country, region, city, browser, os, device } = exchanges[0];
    return {
      id: g.sessionId,
      ip,
      country,
      region,
      city,
      browser,
      os,
      device,
      startedAt: iso(g._min.createdAt!),
      lastAt: iso(g._max.createdAt!),
      blocked: exchanges.filter((e) => BLOCKED.has(e.outcome)).length,
      exchanges: exchanges.map((e) => ({
        id: e.id,
        createdAt: iso(e.createdAt),
        question: e.question,
        reply: e.reply,
        outcome: e.outcome,
        openWindow: e.openWindow,
        latencyMs: e.latencyMs,
      })),
    };
  });

  return { rows, page, pageSize: PAGE_SIZE, total: totals[0]?.n ?? 0 };
}

export async function listAuthEvents(page: number): Promise<Page<AuthRow>> {
  const prisma = db();
  const [rows, total] = await Promise.all([
    prisma.authEvent.findMany({ orderBy: { id: "desc" }, ...offset(page) }),
    prisma.authEvent.count(),
  ]);
  return {
    rows: rows.map(({ createdAt, ...a }) => ({ ...a, createdAt: iso(createdAt) })),
    page,
    pageSize: PAGE_SIZE,
    total,
  };
}
