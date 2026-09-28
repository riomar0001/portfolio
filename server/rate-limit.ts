import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";

/** Rate-limit keys never contain raw client identifiers. */
export const hashId = (value: string) => createHash("sha256").update(value).digest("base64url").slice(0, 24);

export interface Limit {
  key: string;
  max: number;
  windowSeconds: number;
}

/**
 * Fixed-window counter in Postgres — one atomic upsert per limit, so it holds
 * across serverless instances. Returns false once any limit is exceeded.
 */
export async function consume(limits: Limit[]): Promise<boolean> {
  const counts = await Promise.all(
    limits.map(async ({ key, windowSeconds }) => {
      const rows = await db().$queryRaw<{ count: number }[]>`
        INSERT INTO rate_limits (key, count, window_start)
        VALUES (${key}, 1, now())
        ON CONFLICT (key) DO UPDATE SET
          count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                       THEN 1 ELSE rate_limits.count + 1 END,
          window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                              THEN now() ELSE rate_limits.window_start END
        RETURNING count`;
      return Number(rows[0]?.count ?? 0);
    }),
  );
  return counts.every((count, i) => count <= limits[i].max);
}
