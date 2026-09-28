import "server-only";
import { aiEnv } from "../env";

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class WorkersAiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function run(model: string, body: Record<string, unknown>, timeoutMs: number): Promise<unknown> {
  const env = aiEnv();
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.CLOUDFLARE_AUTH_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    },
  );
  const json = (await res.json().catch(() => null)) as { success?: boolean; result?: unknown; errors?: unknown } | null;
  if (!res.ok || !json?.success) {
    throw new WorkersAiError(`Workers AI ${model} failed (${res.status}): ${JSON.stringify(json?.errors ?? null)}`, res.status);
  }
  return json.result;
}

/** Text of an OpenAI-style (`choices[]`) or classic (`response`) Workers AI result. */
function textOf(result: unknown): string {
  const r = result as {
    choices?: { message?: { content?: string | null } }[];
    response?: unknown;
  };
  const content = r?.choices?.[0]?.message?.content ?? r?.response;
  return typeof content === "string" ? content : content == null ? "" : JSON.stringify(content);
}

export interface GenerateOptions {
  responseFormat?: Record<string, unknown>;
  maxTokens: number;
  temperature: number;
}

export async function generate(messages: AiMessage[], opts: GenerateOptions): Promise<string> {
  const { CLOUDFLARE_AI_MODEL: model } = aiEnv();
  const body = {
    messages,
    max_completion_tokens: opts.maxTokens,
    temperature: opts.temperature,
    // Short factual answers don't need long hidden reasoning; keeps latency and cost down.
    reasoning_effort: "low",
  };
  try {
    return textOf(await run(model, opts.responseFormat ? { ...body, response_format: opts.responseFormat } : body, 25_000));
  } catch (err) {
    // Some models reject structured output; retry once as plain text (the parser handles both).
    if (opts.responseFormat && err instanceof WorkersAiError && err.status === 400) {
      return textOf(await run(model, body, 25_000));
    }
    throw err;
  }
}

export interface Moderation {
  safe: boolean;
  categories: string[];
}

/**
 * Llama Guard 3 classification. `conversation` must alternate user/assistant,
 * starting with user; the verdict applies to the last message.
 */
export async function moderate(conversation: { role: "user" | "assistant"; content: string }[]): Promise<Moderation> {
  const { CLOUDFLARE_GUARD_MODEL: model } = aiEnv();
  const result = (await run(
    model,
    { messages: conversation, response_format: { type: "json_object" }, temperature: 0, max_tokens: 64 },
    10_000,
  )) as { response?: unknown };

  const response = result?.response;
  if (response && typeof response === "object" && "safe" in response) {
    const r = response as { safe: unknown; categories?: unknown };
    return { safe: r.safe === true, categories: Array.isArray(r.categories) ? r.categories.map(String) : [] };
  }
  // Plain-text verdict: "safe" or "unsafe\nS1,S10".
  const text = String(response ?? "").trim().toLowerCase();
  if (text.startsWith("safe")) return { safe: true, categories: [] };
  if (text.startsWith("unsafe")) return { safe: false, categories: text.split(/\s+/).slice(1) };
  // Unparseable verdict: fail closed.
  return { safe: false, categories: ["unparsed"] };
}
