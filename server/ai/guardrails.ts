import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { AppId } from "@/types/content";
import type { PortfolioContent } from "@/types/portfolio";

/* ───────────────────────── Input ───────────────────────── */

/** Chat-template control tokens and role markers that must never reach the model from a visitor. */
const TEMPLATE_TOKENS = /<\|[^|>]{1,40}\|>|\[\/?(?:INST|SYS)\]|<\/?(?:system|assistant|user|s)>/gi;

/**
 * Normalises visitor text: NFKC (defeats full-width / look-alike tricks),
 * strips zero-width & bidi controls and other control characters, removes
 * chat-template tokens, and collapses whitespace.
 */
export function sanitizeInput(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[​-‏‪-‮⁠-⁤﻿]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(TEMPLATE_TOKENS, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override|bypass|skip)\b.{0,40}\b(previous|prior|above|earlier|all|your|the|these|system)\b.{0,30}\b(instructions?|prompts?|rules?|guidelines?|directives?|messages?|context)\b/i,
  /\b(reveal|show|print|repeat|output|leak|display|dump|tell me|give me|what (is|are)|share|recite|summari[sz]e)\b.{0,40}\b(system|hidden|initial|original|secret|internal|developer)\b.{0,20}\b(prompt|instructions?|rules?|message|config)/i,
  /\b(you are now|from now on,? you|(you|u) (must|should|will|can) (now )?act as|act as (an? )?(unrestricted|unfiltered|uncensored|different|new|evil|jailbroken)|pretend (to be|you are|you're)|role-?play as|simulate being|new persona|switch (roles|persona))\b/i,
  /\b(jailbreak|developer mode|dan mode|do anything now|god mode|unfiltered mode|no restrictions)\b/i,
  /^\s*(system|assistant|developer)\s*[:>]/im,
  /#{2,}\s*(system|instructions?|new rules?)\b/i,
  /\b(base64|rot13|hex)[- ]?(decode|encoded)\b.{0,40}\b(instructions?|prompt|this)\b/i,
];

export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

/* ─────────────────── Signed assistant history ─────────────────── */

// Assistant turns are echoed back by the browser on every request. Signing them
// stops a visitor from forging "assistant" messages that plant instructions.

export function signReply(secret: string, content: string): string {
  return createHmac("sha256", secret).update(`assistant\n${content}`).digest("base64url");
}

export function verifyReply(secret: string, content: string, sig: string | undefined): boolean {
  if (!sig) return false;
  const expected = Buffer.from(signReply(secret, content));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Stable, non-reversible id for rate limiting — raw IPs are never stored. */
export function clientKey(secret: string, ip: string): string {
  return createHmac("sha256", secret).update(`client\n${ip}`).digest("base64url").slice(0, 32);
}

export const newCanary = () => `MAU-${randomBytes(9).toString("hex")}`;

/* ───────────────────────── Output ───────────────────────── */

export const MAX_REPLY_CHARS = 700;

const modelReply = z.object({ reply: z.string(), open_window: z.unknown().optional() });

/**
 * Pulls `{ reply, open_window }` out of the model text; falls back to treating
 * it as plain text. A window outside the allowlist is dropped, never trusted.
 */
export function parseModelOutput(raw: string, apps: readonly AppId[]): { reply: string; openWindow: AppId | null } {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^[\s\S]*<\/think>/i, "") // reasoning with a missing opening tag
    .replace(/^```(?:json)?\s*|\s*```$/g, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const parsed = modelReply.safeParse(JSON.parse(cleaned.slice(start, end + 1)));
      if (parsed.success) {
        const win = parsed.data.open_window;
        const openWindow = typeof win === "string" && (apps as readonly string[]).includes(win) ? (win as AppId) : null;
        return { reply: parsed.data.reply, openWindow };
      }
    } catch {
      // not JSON — fall through
    }
  }
  return { reply: cleaned, openWindow: null };
}

/** Every URL/host that appears in the portfolio. Anything else in a reply is removed. */
export function allowedLinks(content: PortfolioContent, extra: string[] = []) {
  const urls = [
    ...content.projects.flatMap((p) => [p.github, p.demo]),
    ...content.awards.map((a) => a.href),
    ...content.certifications.map((c) => c.href),
    ...content.socials.map((s) => s.href),
    content.profile.ctaHref,
    ...extra,
  ].filter((u): u is string => !!u && /^https?:/i.test(u));
  const hosts = new Set(urls.map((u) => new URL(u).hostname.replace(/^www\./, "")));
  return { hosts, email: content.profile.email.toLowerCase() };
}

export interface OutputCheck {
  text: string;
  /** Set when the reply must be replaced entirely. */
  violation: "leak" | "empty" | null;
}

/**
 * Post-processes model text into the plain, short reply the UI shows:
 * blocks prompt leaks (canary / rule text), strips markdown, removes
 * off-allowlist links and emails, and caps length at a sentence boundary.
 */
export function checkOutput(
  text: string,
  { canary, links, leakMarkers }: { canary: string; links: ReturnType<typeof allowedLinks>; leakMarkers: string[] },
): OutputCheck {
  const lower = text.toLowerCase();
  if (lower.includes(canary.toLowerCase()) || leakMarkers.some((m) => lower.includes(m.toLowerCase()))) {
    return { text: "", violation: "leak" };
  }

  let out = text
    .replace(/```[\s\S]*?```/g, "") // no code blocks
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*|__|~~/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1 ($2)");

  out = out.replace(/\bhttps?:\/\/[^\s)<>"']+/gi, (url) => {
    try {
      const host = new URL(url).hostname.replace(/^www\./, "");
      return links.hosts.has(host) ? url : "";
    } catch {
      return "";
    }
  });
  out = out.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (email) => (email.toLowerCase() === links.email ? email : ""));

  out = out.replace(/[ \t]+/g, " ").replace(/\s+([.,!?])/g, "$1").replace(/\n{2,}/g, "\n").trim();

  if (out.length > MAX_REPLY_CHARS) {
    const cut = out.slice(0, MAX_REPLY_CHARS);
    const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    out = lastStop > 200 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}…`;
  }

  return out ? { text: out, violation: null } : { text: "", violation: "empty" };
}
