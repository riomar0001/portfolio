import { z } from "zod";
import { windows } from "@/lib/content";
import { recordAppOpen, recordVisit } from "@/server/activity";
import { consume, hashId } from "@/server/rate-limit";
import { getClientInfo, isSameOrigin } from "@/server/request-info";

const windowIds = windows.windows.map((w) => w.id) as [string, ...string[]];

const eventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("visit"),
    path: z.string().max(200).default("/"),
    referrer: z.string().max(500).nullable().default(null),
  }),
  z.object({
    type: z.literal("app"),
    visitId: z.uuid(),
    app: z.enum(windowIds),
  }),
]);

const noContent = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** Visit + mini-app-open beacons from the desktop (see `lib/analytics/client.ts`). */
export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return new Response(null, { status: 403 });

  const info = getClientInfo(req.headers);
  if (info.isBot) return noContent();

  let event: z.infer<typeof eventSchema>;
  try {
    const raw = await req.text();
    if (raw.length > 2048) return new Response(null, { status: 413 });
    event = eventSchema.parse(JSON.parse(raw));
  } catch {
    return new Response(null, { status: 400 });
  }

  try {
    const ok = await consume([{ key: `track:${hashId(info.ip)}`, max: 120, windowSeconds: 60 }]);
    if (!ok) return new Response(null, { status: 429 });

    if (event.type === "visit") {
      const visitId = await recordVisit(info, { path: event.path, referrer: event.referrer });
      return Response.json({ visitId }, { headers: { "Cache-Control": "no-store" } });
    }
    await recordAppOpen(event.visitId, event.app);
    return noContent();
  } catch (err) {
    // Unknown visit id (e.g. purged) or DB hiccup — analytics must never break the site.
    console.error("[track]", (err as Error).message);
    return noContent();
  }
}
