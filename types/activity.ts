/** Admin-only activity data, as returned by `server/actions/monitor.ts`. Dates are ISO strings. */

export interface ClientColumns {
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  browser: string | null;
  os: string | null;
  device: "desktop" | "mobile" | "tablet" | "other";
}

export interface VisitRow extends ClientColumns {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  path: string;
  referrer: string | null;
  /** Mini apps opened during the visit, in order. */
  apps: string[];
}

export type ChatOutcome =
  | "answered"
  | "injection"
  | "unsafe_input"
  | "unsafe_output"
  | "leak"
  | "off_topic"
  | "too_long"
  | "rate_limited"
  | "error";

/** One question + reply within a chat session. */
export interface ChatExchange {
  id: number;
  createdAt: string;
  question: string;
  reply: string;
  outcome: ChatOutcome;
  openWindow: string | null;
  latencyMs: number | null;
}

/** A chat thread (one per page load), with its full transcript. */
export interface ChatSessionRow extends ClientColumns {
  id: string;
  startedAt: string;
  lastAt: string;
  /** Guardrail refusals (injection, unsafe, leak, …) within the session. */
  blocked: number;
  exchanges: ChatExchange[];
}

export type AuthEventType = "login" | "login_failed" | "logout" | "password_changed" | "password_change_failed";

export interface AuthRow extends ClientColumns {
  id: number;
  createdAt: string;
  type: AuthEventType;
  email: string | null;
  reason: string | null;
}

/** One page of a log, newest first. `page` is 1-based. */
export interface Page<T> {
  rows: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Count {
  label: string;
  count: number;
}

export interface Overview {
  totals: {
    visits24h: number;
    visits7d: number;
    visits30d: number;
    uniqueVisitors30d: number;
    appOpens30d: number;
    chatSessions30d: number;
    chats30d: number;
    blockedChats30d: number;
    failedLogins7d: number;
  };
  /** Last 14 days in the profile time zone, oldest first. */
  daily: { day: string; visits: number; chats: number }[];
  countries: Count[];
  browsers: Count[];
  os: Count[];
  devices: Count[];
  apps: Count[];
  outcomes: Count[];
  retentionDays: number;
}
