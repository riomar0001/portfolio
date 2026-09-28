"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { useRootSession } from "@/hooks/useRootSession";
import { terminal } from "@/lib/content";
import { interpolate } from "@/lib/format";
import { type TerminalLine, contentSummary, runCommand } from "@/lib/terminal/commands";
import { currentTheme, readThemePref, setThemePref } from "@/lib/theme";
import { fetchLogins } from "@/server/actions/monitor";
import type { AppId } from "@/types/content";
import type { PortfolioContent } from "@/types/portfolio";

/** Delay before a command's effect runs, so its output line paints first. */
const EFFECT_DELAY_MS = 60;

/**
 * What the prompt is currently asking for.
 * `sudo su`: command → email → password. `passwd`: current → next → confirm.
 */
export type TerminalMode =
  | { kind: "command" }
  | { kind: "busy" }
  | { kind: "email" }
  | { kind: "password"; email: string }
  | { kind: "passwd-current" }
  | { kind: "passwd-next"; current: string }
  | { kind: "passwd-confirm"; current: string; next: string };

interface Options {
  content: PortfolioContent;
  root: ReturnType<typeof useRootSession>;
  onOpen: (app: AppId) => void;
  onAsk: (question: string) => void;
}

const { auth, passwd, last } = terminal;
const COMMAND: TerminalMode = { kind: "command" };

/** Modes whose input must be masked and never echoed. */
export const isSecretMode = (mode: TerminalMode) =>
  mode.kind === "password" || mode.kind === "passwd-current" || mode.kind === "passwd-next" || mode.kind === "passwd-confirm";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Terminal scrollback, prompt state and the root sign-in / passwd flows. */
export function useTerminal({ content, root, onOpen, onAsk }: Options) {
  const [lines, setLines] = useState<TerminalLine[]>([{ text: terminal.greeting, kind: "dim" }]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<TerminalMode>(COMMAND);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const append = useCallback(
    (next: TerminalLine[]) => setLines((prev) => [...prev, ...next].slice(-terminal.maxLines)),
    [],
  );
  const later = (fn: () => void) => timers.current.push(setTimeout(fn, EFFECT_DELAY_MS));

  const prompt = (() => {
    switch (mode.kind) {
      case "email":
        return auth.emailPrompt;
      case "password":
        return interpolate(auth.passwordPrompt, { email: mode.email });
      case "passwd-current":
        return passwd.current;
      case "passwd-next":
        return passwd.next;
      case "passwd-confirm":
        return passwd.confirm;
      default:
        return root.isRoot ? terminal.rootPrompt : terminal.prompt;
    }
  })();

  const grantRoot = useCallback(
    () => append([{ text: auth.welcome, kind: "hi" }, ...contentSummary(content)]),
    [append, content],
  );

  const startSudo = useCallback(async () => {
    if (root.isRoot) return append([{ text: auth.alreadyRoot, kind: "dim" }]);
    setMode({ kind: "busy" });
    try {
      if (await root.resume()) {
        grantRoot();
        setMode(COMMAND);
        return;
      }
    } catch {
      // No usable session — fall through to the login prompt.
    }
    setMode({ kind: "email" });
  }, [root, append, grantRoot]);

  const printLast = useCallback(async () => {
    setMode({ kind: "busy" });
    try {
      const { rows } = await fetchLogins(1);
      if (!rows.length) append([{ text: last.empty, kind: "dim" }]);
      else {
        append([
          { text: last.title, kind: "hi" },
          ...rows.map((r) => ({
            text: `  ${(r.email ?? "?").padEnd(28)} ${r.type.padEnd(22)} ${r.ip.padEnd(16)} ${[r.city, r.country].filter(Boolean).join(", ").padEnd(18)} ${when(r.createdAt)}`,
            kind: (r.type.endsWith("failed") ? "err" : "out") as TerminalLine["kind"],
          })),
          { text: interpolate(last.wtmp, { date: when(rows.at(-1)!.createdAt) }), kind: "dim" },
        ]);
      }
    } catch (err) {
      append([{ text: (err as Error).message, kind: "err" }]);
    }
    setMode(COMMAND);
  }, [append]);

  const submit = useCallback(
    async (raw: string) => {
      setInput("");

      switch (mode.kind) {
        case "busy":
          return;

        case "email": {
          const email = raw.trim();
          append([{ text: `${auth.emailPrompt} ${email}`, kind: "cmd" }]);
          setMode(email ? { kind: "password", email } : COMMAND);
          return;
        }

        case "password": {
          // Passwords are never echoed or kept in scrollback.
          append([
            { text: interpolate(auth.passwordPrompt, { email: mode.email }), kind: "cmd" },
            { text: auth.verifying, kind: "dim" },
          ]);
          setMode({ kind: "busy" });
          try {
            const result = await root.signIn(mode.email, raw);
            if (result.ok) grantRoot();
            else {
              const text =
                result.reason === "notAdmin"
                  ? interpolate(auth.notAdmin, { email: mode.email })
                  : result.reason === "locked"
                    ? auth.locked
                    : auth.failed;
              append([{ text, kind: "err" }]);
            }
          } catch (err) {
            append([
              { text: auth.failed, kind: "err" },
              { text: (err as Error).message, kind: "dim" },
            ]);
          }
          setMode(COMMAND);
          return;
        }

        case "passwd-current":
          append([{ text: passwd.current, kind: "cmd" }]);
          setMode(raw ? { kind: "passwd-next", current: raw } : COMMAND);
          return;

        case "passwd-next":
          append([{ text: passwd.next, kind: "cmd" }]);
          setMode(raw ? { kind: "passwd-confirm", current: mode.current, next: raw } : COMMAND);
          return;

        case "passwd-confirm": {
          append([{ text: passwd.confirm, kind: "cmd" }]);
          if (raw !== mode.next) {
            append([{ text: passwd.mismatch, kind: "err" }]);
            setMode(COMMAND);
            return;
          }
          setMode({ kind: "busy" });
          try {
            const res = await root.changePassword(mode.current, mode.next);
            append([
              res.ok
                ? { text: passwd.updated, kind: "hi" }
                : { text: interpolate(passwd.failed, { error: res.error }), kind: "err" },
            ]);
          } catch (err) {
            append([{ text: interpolate(passwd.failed, { error: (err as Error).message }), kind: "err" }]);
          }
          setMode(COMMAND);
          return;
        }
      }

      const { lines: output, effect } = runCommand(raw, { content, isRoot: root.isRoot, prompt });
      if (effect?.type === "clear") {
        setLines([]);
        return;
      }
      append(output);

      switch (effect?.type) {
        case "open":
          later(() => onOpen(effect.app));
          break;
        case "ask":
          later(() => onAsk(effect.question));
          break;
        case "sudo":
          await startSudo();
          break;
        case "passwd":
          setMode({ kind: "passwd-current" });
          break;
        case "last":
          await printLast();
          break;
        case "theme": {
          if (effect.pref) setThemePref(effect.pref);
          const pref = readThemePref();
          append([
            {
              text: interpolate(terminal.messages.theme, { pref: pref === "system" ? "auto" : pref, theme: currentTheme() }),
              kind: "dim",
            },
          ]);
          break;
        }
        case "exit":
          await root.signOut();
          append([{ text: auth.exitRoot, kind: "dim" }]);
          break;
      }
    },
    [mode, content, root, prompt, append, grantRoot, startSudo, printLast, onOpen, onAsk],
  );

  /** Ctrl+C / Escape: abandon a sign-in or passwd prompt. */
  const cancel = useCallback(() => {
    if (mode.kind === "command" || mode.kind === "busy") return;
    setInput("");
    append([{ text: auth.cancelled, kind: "dim" }]);
    setMode(COMMAND);
  }, [mode, append]);

  return useMemo(
    () => ({ lines, input, setInput, submit, cancel, mode, prompt }),
    [lines, input, submit, cancel, mode, prompt],
  );
}

export type TerminalSession = ReturnType<typeof useTerminal>;
