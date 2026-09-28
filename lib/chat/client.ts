import { getVisitId } from "@/lib/analytics/client";
import type { AppId } from "@/types/content";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  /** Server signature on assistant replies; unsigned assistant turns are ignored by the API. */
  sig?: string;
}

/** Response of `POST /api/chat` (see `app/api/chat/route.ts`). */
export interface ChatReply {
  reply: string;
  openWindow?: AppId;
  sig?: string;
  error?: string;
}

export async function requestChatReply(
  messages: ChatMessage[],
  sessionId: string,
  signal?: AbortSignal,
): Promise<ChatReply> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, sessionId, visitId: getVisitId() }),
    signal,
  });
  const data = (await res.json().catch(() => null)) as ChatReply | null;
  // Guardrail responses (rate limited, refusals) still carry a reply to show.
  if (data?.reply) return data;
  throw new Error(`Chat request failed: ${res.status}`);
}
