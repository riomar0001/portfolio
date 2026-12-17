/** Schemas for the static UI copy / config in `/content`. Portfolio data lives in the database — see `types/portfolio.ts`. */

import type { GlassRangeKey } from "@/lib/glass";

export type AppId =
  | "about"
  | "projects"
  | "skills"
  | "experience"
  | "awards"
  | "certs"
  | "contact"
  | "chat"
  | "terminal"
  | "monitor";

/** Every window on the desktop: the launchable apps, the welcome note and the chat transcript viewer. */
export type WindowId = AppId | "note" | "chatlog";

export type WindowVariant = "glass" | "note" | "dark";

/** A CSS `[left, top]` pair, e.g. `["max(120px, 9vw)", "64px"]`. */
export type CssPosition = [string, string];

export interface LinkItem {
  label: string;
  href: string;
}

export interface SiteContent {
  title: string;
  description: string;
  lang: string;
  brand: { name: string; glyph: string };
  mobileBreakpoint: number;
  windowControls: { close: string; minimize: string };
  themeToggle: { toDark: string; toLight: string };
  menubar: {
    links: { label: string; app: AppId }[];
    status: string;
  };
  boot: {
    lines: { text: string; highlight?: boolean }[];
  };
}

export interface DesktopApp {
  id: AppId;
  label: string;
  glyph: string;
  photo?: boolean;
  /** Only shown (and openable) in root mode. */
  rootOnly?: boolean;
  bg: string;
  fg: string;
}

export interface WindowConfig {
  id: WindowId;
  title: string;
  file: string;
  width: number;
  variant: WindowVariant;
  resizable: boolean;
  /** Admin-only window: closed when leaving root mode. */
  rootOnly?: boolean;
  position: { desktop: CssPosition; mobile: CssPosition };
}

export interface WindowsContent {
  initial: { desktop: WindowId[]; mobile: WindowId[] };
  windows: WindowConfig[];
}

export interface WelcomeContent {
  heading: string;
  lines: string[];
  terminalHint: { before: string; command: string; after: string };
  cta: string;
}

export interface ProjectsCopy {
  labels: { github: string; demo: string; empty: string };
  links: LinkItem[];
}

export interface AwardsCopy {
  labels: { view: string; empty: string };
}

export interface CertificationsCopy {
  labels: { view: string; empty: string };
}

export interface ContactCopy {
  heading: string;
  emailLabel: string;
  labels: { copy: string; copied: string };
}

export interface TerminalContent {
  prompt: string;
  rootPrompt: string;
  inputLabel: string;
  greeting: string;
  maxLines: number;
  help: string[];
  rootHelp: string[];
  messages: {
    projectsTip: string;
    certLink: string;
    opening: string;
    openingChat: string;
    noSuchApp: string;
    sudo: string;
    notFound: string;
    notRoot: string;
    empty: string;
    theme: string;
    themeUsage: string;
  };
  auth: {
    emailPrompt: string;
    passwordPrompt: string;
    verifying: string;
    failed: string;
    notAdmin: string;
    welcome: string;
    alreadyRoot: string;
    summaryTitle: string;
    exitRoot: string;
    cancelled: string;
    locked: string;
  };
  passwd: { current: string; next: string; confirm: string; mismatch: string; updated: string; failed: string };
  last: { title: string; empty: string; wtmp: string };
}

export interface ChatContent {
  assistantName: string;
  greeting: string;
  placeholder: string;
  inputLabel: string;
  sendLabel: string;
  maxInputChars: number;
  suggestions: string[];
  persona: string[];
  replies: {
    fallback: string;
    offTopic: string;
    unsafe: string;
    injection: string;
    rateLimited: string;
    tooLong: string;
    busy: string;
  };
}

export interface CmsCopy {
  badge: string;
  actions: {
    add: string;
    edit: string;
    delete: string;
    confirmDelete: string;
    save: string;
    saving: string;
    cancel: string;
    editProfile: string;
    back: string;
  };
  editor: {
    create: string;
    update: string;
    keepImage: string;
    imageHint: string;
    error: string;
  };
  empty: { skills: string; experience: string; socials: string };
  cropper: Record<"frameLabel" | "zoom" | "zoomIn" | "zoomOut" | "centre" | "choose" | "replace" | "remove" | "drop" | "ratio", string>;
}

export interface MonitorCopy {
  tabs: Record<"overview" | "visits" | "chats" | "logins" | "appearance" | "account", string>;
  actions: { refresh: string; loading: string };
  overview: Record<
    | "visits24h" | "visits7d" | "visits30d" | "unique30d" | "appOpens30d" | "chatSessions30d" | "chats30d" | "blocked30d" | "failedLogins7d"
    | "dailyTitle" | "dailyTooltip" | "countries" | "browsers" | "os" | "devices" | "apps" | "outcomes" | "empty" | "retention",
    string
  >;
  columns: Record<
    "time" | "ip" | "location" | "browser" | "apps" | "question" | "reply" | "outcome" | "event" | "account" | "started" | "messages" | "preview",
    string
  >;
  chat: Record<"blocked" | "visitor" | "assistant" | "latency" | "open" | "none" | "session" | "span", string>;
  pager: Record<"prev" | "next" | "status", string>;
  unknownLocation: string;
  noApps: string;
  empty: string;
  events: Record<string, string>;
  outcomes: Record<string, string>;
  appearance: {
    title: string;
    intro: string;
    enabled: string;
    enabledHint: string;
    fields: Record<GlassRangeKey, { label: string; hint: string }>;
    save: string;
    saving: string;
    discard: string;
    defaults: string;
    saved: string;
    unsaved: string;
  };
  account: Record<"title" | "signedInAs" | "current" | "next" | "confirm" | "hint" | "submit" | "saving" | "mismatch" | "success", string>;
}
