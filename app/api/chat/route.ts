import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import type { ChatOutcome } from "@/generated/prisma/client";
import type { ChatReply } from "@/lib/chat/client";
import { chat } from "@/lib/content";
import { interpolate } from "@/lib/format";
import { recordChat } from "@/server/activity";
import {
  allowedLinks,
  checkOutput,
  clientKey,
  looksLikeInjection,
  newCanary,
  parseModelOutput,
  sanitizeInput,
  signReply,
  verifyReply,
} from "@/server/ai/guardrails";
import { LEAK_MARKERS, OPENABLE_APPS, buildSystemPrompt, replyFormat } from "@/server/ai/prompt";
import { type AiMessage, generate, moderate } from "@/server/ai/workers-ai";
import { aiEnv } from "@/server/env";
import { getPortfolio } from "@/server/portfolio";
import { consume } from "@/server/rate-limit";
import { getClientInfo, isSameOrigin } from "@/server/request-info";

const MAX_BODY_BYTES = 32 * 1024;
const HISTORY_TURNS = 8;

const bodySchema = z.object({
  sessionId: z.uuid().optional(),
  visitId: z.uuid().nullable().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
        sig: z.string().max(128).optional(),
      }),
    )
    .min(1)
    .max(40),
});

const json = (body: ChatReply, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const started = Date.now();
  let env: ReturnType<typeof aiEnv>;
  try {
    env = aiEnv();
  } catch (err) {
    console.error("[chat]", (err as Error).message);
    return json({ reply: "", error: "unavailable" }, 503);
  }

  // 1. Transport checks: origin, content type, body size, schema.
  if (!isSameOrigin(req.headers)) return json({ reply: "", error: "forbidden" }, 403);
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return json({ reply: "", error: "unsupported" }, 415);
  }
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json({ reply: "", error: "too_large" }, 413);
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(JSON.parse(raw));
  } catch {
    return json({ reply: "", error: "bad_request" }, 400);
  }

  const last = body.messages.at(-1)!;
  if (last.role !== "user") return json({ reply: "", error: "bad_request" }, 400);
  const question = sanitizeInput(last.content);
  if (!question) return json({ reply: "", error: "bad_request" }, 400);

  const client = getClientInfo(req.headers);
  // One id per chat thread; the browser keeps it for the whole page load.
  const sessionId = body.sessionId ?? body.visitId ?? randomUUID();

  /**
   * Signs the reply (the browser echoes it back) and logs the exchange after
   * responding. Rate-limited requests are not logged, so floods can't fill the table.
   */
  const respond = (text: string, outcome: ChatOutcome, status = 200, openWindow?: ChatReply["openWindow"]) => {
    if (outcome !== "rate_limited") {
      after(() =>
        recordChat(client, {
          sessionId,
          visitId: body.visitId ?? null,
          question,
          reply: text,
          outcome,
          openWindow,
          latencyMs: Date.now() - started,
        }).catch((err) => console.error("[chat] log failed", err)),
      );
    }
    return json({ reply: text, openWindow, sig: signReply(env.CHAT_SIGNING_SECRET, text) }, status);
  };

  let content;
  try {
    content = await getPortfolio();
  } catch (err) {
    console.error("[chat] portfolio unavailable", err);
    return json({ reply: "", error: "unavailable" }, 503);
  }
  const email = content.profile.email;

  // 2. Rate limits (per client, and a global budget cap) before spending any tokens.
  try {
    const id = clientKey(env.CHAT_SIGNING_SECRET, client.ip);
    const allowed = await consume([
      { key: `chat:min:${id}`, max: 8, windowSeconds: 60 },
      { key: `chat:day:${id}`, max: 80, windowSeconds: 86_400 },
      { key: "chat:global:day", max: 3000, windowSeconds: 86_400 },
    ]);
    if (!allowed) return respond(chat.replies.rateLimited, "rate_limited", 429);
  } catch (err) {
    console.error("[chat] rate limiter failed", err);
    return respond(interpolate(chat.replies.fallback, { email }), "error", 503);
  }

  // 3. Latest visitor message must be short.
  if (question.length > chat.maxInputChars) {
    return respond(interpolate(chat.replies.tooLong, { max: String(chat.maxInputChars) }), "too_long");
  }

  // 4. Prompt-injection heuristics — refused without calling the model.
  if (looksLikeInjection(question)) return respond(chat.replies.injection, "injection");

  // 5. History: keep only well-formed turns — user turns that pass the same
  //    filters, assistant turns carrying a valid server signature.
  const history: AiMessage[] = [];
  for (const m of body.messages.slice(0, -1).slice(-HISTORY_TURNS)) {
    if (m.role === "assistant") {
      if (verifyReply(env.CHAT_SIGNING_SECRET, m.content, m.sig)) history.push({ role: "assistant", content: m.content });
    } else {
      const text = sanitizeInput(m.content);
      if (text && text.length <= chat.maxInputChars && !looksLikeInjection(text)) history.push({ role: "user", content: text });
    }
  }

  const canary = newCanary();

  try {
    const messages: AiMessage[] = [
      { role: "system", content: buildSystemPrompt(content, canary) },
      ...history,
      { role: "user", content: question },
    ];

    // 6. Input moderation runs alongside generation; its verdict gates the answer.
    const [inputVerdict, rawOutput] = await Promise.all([
      moderate([{ role: "user", content: question }]),
      generate(messages, { responseFormat: replyFormat, maxTokens: 700, temperature: 0.3 }),
    ]);
    if (!inputVerdict.safe) {
      console.warn("[chat] input flagged", inputVerdict.categories);
      return respond(chat.replies.unsafe, "unsafe_input");
    }

    // 7. Output: parse, validate the window, scrub, and check for prompt leaks.
    const parsed = parseModelOutput(rawOutput, OPENABLE_APPS);
    const checked = checkOutput(parsed.reply, { canary, links: allowedLinks(content), leakMarkers: LEAK_MARKERS });
    if (checked.violation === "leak") {
      console.warn("[chat] blocked prompt leak");
      return respond(chat.replies.injection, "leak");
    }
    if (checked.violation === "empty") return respond(chat.replies.offTopic, "off_topic");

    // 8. Output moderation on the final text.
    const outputVerdict = await moderate([
      { role: "user", content: question },
      { role: "assistant", content: checked.text },
    ]);
    if (!outputVerdict.safe) {
      console.warn("[chat] output flagged", outputVerdict.categories);
      return respond(chat.replies.unsafe, "unsafe_output");
    }

    const outcome: ChatOutcome = checked.text === chat.replies.offTopic ? "off_topic" : "answered";
    return respond(checked.text, outcome, 200, parsed.openWindow ?? undefined);
  } catch (err) {
    // Fail closed: if generation or moderation is unavailable, nothing unchecked is returned.
    console.error("[chat]", err);
    return respond(interpolate(chat.replies.fallback, { email }), "error", 502);
  }
}
