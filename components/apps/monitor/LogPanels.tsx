"use client";

import { useEffect, useRef } from "react";
import { useCms } from "@/context/CmsContext";
import { usePortfolio } from "@/context/PortfolioContext";
import { usePagedLog } from "@/hooks/useAdminData";
import { monitor } from "@/lib/content";
import { cn } from "@/lib/cn";
import { interpolate } from "@/lib/format";
import { fetchChatSessions, fetchLogins, fetchVisits } from "@/server/actions/monitor";
import type { AuthRow, ChatSessionRow, ClientColumns, VisitRow } from "@/types/activity";
import { client, formatTime, location } from "./format";
import { type Column, LogTable } from "./LogTable";

const c = monitor.columns;

/** Who (IP), where, and with what — shared by every log. */
function clientColumns<T extends ClientColumns>(): Column<T>[] {
  return [
    { header: c.ip, className: "mono whitespace-nowrap", cell: (r) => r.ip },
    { header: c.location, cell: (r) => location(r) },
    { header: c.browser, cell: (r) => client(r) },
  ];
}

export function VisitsPanel({ refreshKey }: { refreshKey: number }) {
  const { profile } = usePortfolio();
  const log = usePagedLog(fetchVisits);
  useRefresh(refreshKey, log.refresh);

  const columns: Column<VisitRow>[] = [
    { header: c.time, className: "whitespace-nowrap", cell: (r) => formatTime(r.createdAt, profile.timeZone) },
    ...clientColumns<VisitRow>(),
    {
      header: c.apps,
      cell: (r) =>
        r.apps.length ? (
          <div className="flex flex-wrap gap-1">
            {r.apps.map((app, i) => (
              <span key={i} className="mono rounded-full border border-ink/15 bg-glass/70 px-1.5 text-[10px]">
                {app}
              </span>
            ))}
          </div>
        ) : (
          monitor.noApps
        ),
    },
  ];
  return <LogTable columns={columns} rowKey={(r) => r.id} onPage={log.goTo} {...log} />;
}

/** One row per chat session; opening a row shows its transcript in its own window. */
export function ChatsPanel({ refreshKey }: { refreshKey: number }) {
  const { profile } = usePortfolio();
  const { chatSession, openChatSession } = useCms();
  const log = usePagedLog(fetchChatSessions);
  useRefresh(refreshKey, log.refresh);

  const columns: Column<ChatSessionRow>[] = [
    { header: c.started, className: "whitespace-nowrap", cell: (r) => formatTime(r.startedAt, profile.timeZone) },
    ...clientColumns<ChatSessionRow>(),
    {
      header: c.messages,
      className: "whitespace-nowrap",
      cell: (r) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold tabular-nums">{r.exchanges.length}</span>
          {r.blocked > 0 && (
            <span className="mono w-fit rounded-full border border-danger/60 bg-danger/10 px-1.5 text-[10px]">
              {interpolate(monitor.chat.blocked, { n: String(r.blocked) })}
            </span>
          )}
        </span>
      ),
    },
    {
      header: c.preview,
      className: "min-w-[200px]",
      cell: (r) => (
        <span title={r.exchanges[0]?.question} className="line-clamp-2">
          {r.exchanges[0]?.question}
        </span>
      ),
    },
  ];

  return (
    <LogTable
      columns={columns}
      rowKey={(r) => r.id}
      onPage={log.goTo}
      onOpen={openChatSession}
      openLabel={monitor.chat.open}
      activeKey={chatSession?.id}
      {...log}
    />
  );
}

export function LoginsPanel({ refreshKey }: { refreshKey: number }) {
  const { profile } = usePortfolio();
  const log = usePagedLog(fetchLogins);
  useRefresh(refreshKey, log.refresh);

  const columns: Column<AuthRow>[] = [
    { header: c.time, className: "whitespace-nowrap", cell: (r) => formatTime(r.createdAt, profile.timeZone) },
    ...clientColumns<AuthRow>(),
    {
      header: c.event,
      cell: (r) => (
        <span className={cn("font-semibold", r.type.endsWith("failed") && "text-danger")}>
          {monitor.events[r.type] ?? r.type}
          {r.reason && <span className="block text-[11px] font-normal text-ink-muted">{r.reason}</span>}
        </span>
      ),
    },
    { header: c.account, className: "mono", cell: (r) => r.email ?? "—" },
  ];
  return <LogTable columns={columns} rowKey={(r) => r.id} onPage={log.goTo} {...log} />;
}

/** Re-fetches when the monitor's Refresh button bumps `key`. */
function useRefresh(key: number, refresh: () => void) {
  const first = useRef(key);
  useEffect(() => {
    if (key !== first.current) refresh();
  }, [key, refresh]);
}
