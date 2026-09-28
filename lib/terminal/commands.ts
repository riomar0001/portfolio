import { findApp, terminal, visibleApps } from "@/lib/content";
import { interpolate } from "@/lib/format";
import type { AppId } from "@/types/content";
import type { PortfolioContent } from "@/types/portfolio";

export type TerminalLineKind = "cmd" | "out" | "hi" | "dim" | "err";

export interface TerminalLine {
  text: string;
  kind: TerminalLineKind;
}

export type CommandEffect =
  | { type: "clear" }
  | { type: "open"; app: AppId }
  | { type: "ask"; question: string }
  | { type: "sudo" }
  | { type: "exit" }
  | { type: "passwd" }
  | { type: "theme"; pref: "light" | "dark" | "system" | null }
  | { type: "last" };

export interface CommandResult {
  lines: TerminalLine[];
  effect?: CommandEffect;
}

export interface CommandContext {
  content: PortfolioContent;
  isRoot: boolean;
  prompt: string;
}

const { messages } = terminal;

const list = (items: string[]) => (items.length ? items.join(", ") : messages.empty);

/** Per-app overview of what's in the CMS — printed on `sudo su` and `status`. */
export function contentSummary(c: PortfolioContent): TerminalLine[] {
  const row = (app: string, detail: string): TerminalLine => ({ text: `  ${app.padEnd(12)} ${detail}`, kind: "out" });
  return [
    { text: terminal.auth.summaryTitle, kind: "hi" },
    row("about", `${c.profile.name} — ${c.profile.role} · ${c.profile.bio.length} paragraphs`),
    row("projects", `${c.projects.length} · ${list(c.projects.map((p) => p.slug))}`),
    row("skills", `${c.skills.length} · ${list(c.skills.map((s) => `${s.name} (${s.items.length})`))}`),
    row("experience", `${c.experience.length} · ${list(c.experience.map((e) => e.role))}`),
    row("awards", `${c.awards.length} · ${list(c.awards.map((a) => a.title))}`),
    row("certs", `${c.certifications.length} · ${list(c.certifications.map((x) => x.short))}`),
    row("contact", `${c.profile.email} · ${c.socials.length} links`),
  ];
}

/** Pure command interpreter: returns printed lines plus any side effect for the caller to run. */
export function runCommand(raw: string, { content, isRoot, prompt }: CommandContext): CommandResult {
  const input = raw.trim();
  const [name = "", ...args] = input.split(/\s+/);
  const arg = args.join(" ").toLowerCase();
  const { profile } = content;

  const lines: TerminalLine[] = [{ text: `${prompt} ${input}`, kind: "cmd" }];
  const print = (text: string, kind: TerminalLineKind = "out") => lines.push({ text, kind });

  switch (name.toLowerCase()) {
    case "":
      break;
    case "help":
      terminal.help.forEach((line) => print(line));
      if (isRoot) terminal.rootHelp.forEach((line) => print(line, "hi"));
      break;
    case "whoami":
      if (isRoot) print("root", "hi");
      print(`${profile.name} — ${profile.role}`, "hi");
      print(`${profile.location} · ${profile.availability}`);
      break;
    case "about":
      print(profile.summary);
      break;
    case "projects":
      content.projects.forEach((p, i) => print(`[${i + 1}] ${p.title}  →  ${p.github}`));
      print(messages.projectsTip, "dim");
      break;
    case "skills":
      content.skills.forEach((c) => {
        print(c.name, "hi");
        print(`  ${c.items.join(", ")}`);
      });
      break;
    case "experience":
      content.experience.forEach((e) => print(`${e.period.padEnd(22)} ${e.role} — ${e.org}`));
      break;
    case "awards":
      content.awards.forEach((a) => print(`${a.date.padEnd(14)} ${a.title}`));
      break;
    case "certs":
      content.certifications.forEach((c) => print(`${c.title}  →  ${messages.certLink}`));
      break;
    case "contact":
      print(profile.email, "hi");
      content.socials.filter((s) => !s.href.startsWith("mailto:")).forEach((s) => print(s.handle));
      break;
    case "ls":
      print(visibleApps(isRoot).map((a) => a.id).join("   "));
      break;
    case "open": {
      const app = findApp(arg, isRoot);
      if (!app) {
        print(interpolate(messages.noSuchApp, { app: arg }), "err");
        break;
      }
      print(interpolate(messages.opening, { app: app.id }), "dim");
      return { lines, effect: { type: "open", app: app.id } };
    }
    case "ask":
      print(messages.openingChat, "dim");
      return { lines, effect: { type: "ask", question: args.join(" ") } };
    case "sudo":
      if (arg === "su" || arg === "su -" || arg === "-i") return { lines, effect: { type: "sudo" } };
      print(messages.sudo, "err");
      break;
    case "status":
      if (!isRoot) print(interpolate(messages.notRoot, { cmd: name }), "err");
      else lines.push(...contentSummary(content));
      break;
    case "passwd":
    case "last":
      if (!isRoot) print(interpolate(messages.notRoot, { cmd: name }), "err");
      else return { lines, effect: { type: name.toLowerCase() as "passwd" | "last" } };
      break;
    case "exit":
    case "logout":
      if (!isRoot) print(interpolate(messages.notRoot, { cmd: name }), "err");
      else return { lines, effect: { type: "exit" } };
      break;
    case "theme": {
      const pref = arg === "auto" || arg === "system" ? "system" : arg === "light" || arg === "dark" ? arg : null;
      if (arg && !pref) {
        print(messages.themeUsage, "err");
        break;
      }
      return { lines, effect: { type: "theme", pref } };
    }
    case "clear":
      return { lines: [], effect: { type: "clear" } };
    default:
      print(interpolate(messages.notFound, { cmd: name }), "err");
  }
  return { lines };
}
