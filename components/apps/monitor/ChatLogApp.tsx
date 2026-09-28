"use client";

import { useCms } from "@/context/CmsContext";
import { usePortfolio } from "@/context/PortfolioContext";
import { monitor } from "@/lib/content";
import { cn } from "@/lib/cn";
import { interpolate } from "@/lib/format";
import type { ChatExchange } from "@/types/activity";
import { client, formatTime, location } from "./format";

/** Root-only window: the full transcript of the chat session picked in System Monitor. */
export function ChatLogApp() {
  const { isRoot, chatSession: s } = useCms();
  const { profile } = usePortfolio();
  if (!isRoot) return null;
  if (!s) return <p className="mono p-5 text-[12px] text-ink-muted">{monitor.chat.none}</p>;

  const tz = profile.timeZone;
  const meta: [string, string][] = [
    [monitor.columns.ip, s.ip],
    [monitor.columns.location, location(s)],
    [monitor.columns.browser, client(s)],
    [monitor.columns.messages, String(s.exchanges.length)],
  ];

  return (
    <div className="flex flex-col">
      <header className="flex flex-col gap-2 border-b border-edge/70 bg-glass/30 px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="mono text-[12px] font-semibold">{interpolate(monitor.chat.session, { id: s.id.slice(0, 8) })}</h3>
          <span className="mono text-[11px] text-ink-muted">
            {interpolate(monitor.chat.span, { start: formatTime(s.startedAt, tz), end: formatTime(s.lastAt, tz) })}
          </span>
        </div>
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2">
          {meta.map(([label, value]) => (
            <div key={label}>
              <dt className="mono text-[10px] text-ink-muted uppercase">{label}</dt>
              <dd className={cn("text-[12px] font-semibold", label === monitor.columns.ip && "mono")}>{value}</dd>
            </div>
          ))}
        </dl>
        {s.blocked > 0 && (
          <span className="mono w-fit rounded-full border border-danger/60 bg-danger/10 px-2 text-[10px]">
            {interpolate(monitor.chat.blocked, { n: String(s.blocked) })}
          </span>
        )}
      </header>
      <ol className="flex flex-col gap-4 p-4">
        {s.exchanges.map((e) => (
          <Exchange key={e.id} exchange={e} timeZone={tz} />
        ))}
      </ol>
    </div>
  );
}

function Exchange({ exchange: e, timeZone }: { exchange: ChatExchange; timeZone: string }) {
  return (
    <li className="flex flex-col gap-1.5">
      <div className="mono flex flex-wrap items-center gap-2 text-[10px] text-ink-muted">
        <span>{formatTime(e.createdAt, timeZone)}</span>
        <span
          className={cn(
            "rounded-full border px-1.5",
            e.outcome === "answered" ? "border-ink/15 bg-glass/70" : "border-danger/60 bg-danger/10 text-ink",
          )}
        >
          {monitor.outcomes[e.outcome] ?? e.outcome}
          {e.openWindow && ` → ${e.openWindow}`}
        </span>
        {e.latencyMs != null && <span>{interpolate(monitor.chat.latency, { ms: String(e.latencyMs) })}</span>}
      </div>
      <p className="max-w-[85%] self-end rounded-[14px_14px_4px_14px] bg-azure px-3 py-2 text-[13px] whitespace-pre-wrap text-white">
        <span className="sr-only">{monitor.chat.visitor}: </span>
        {e.question}
      </p>
      <p className="max-w-[85%] self-start rounded-[14px_14px_14px_4px] border border-edge/80 bg-glass/80 px-3 py-2 text-[13px] whitespace-pre-wrap">
        <span className="sr-only">{monitor.chat.assistant}: </span>
        {e.reply}
      </p>
    </li>
  );
}
