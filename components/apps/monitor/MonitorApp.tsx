"use client";

import { useState } from "react";
import { useCms } from "@/context/CmsContext";
import { useAdminData } from "@/hooks/useAdminData";
import { monitor } from "@/lib/content";
import { cn } from "@/lib/cn";
import { fetchOverview } from "@/server/actions/monitor";
import { AccountPanel } from "./AccountPanel";
import { AppearancePanel } from "./AppearancePanel";
import { ChatsPanel, LoginsPanel, VisitsPanel } from "./LogPanels";
import { OverviewPanel } from "./OverviewPanel";

type Tab = keyof typeof monitor.tabs;
const tabs = Object.keys(monitor.tabs) as Tab[];

/** Root-only: visitor/chat/login logs, statistics and account settings. */
export function MonitorApp() {
  const { isRoot } = useCms();
  const [tab, setTab] = useState<Tab>("overview");
  const [refreshKey, setRefreshKey] = useState(0);

  if (!isRoot) return null;

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-edge/70 bg-glass/30 px-4 py-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "cursor-pointer rounded-full border border-edge/70 px-3 py-1 text-[12px] font-semibold",
              tab === t ? "bg-ink text-paper" : "bg-glass/50",
            )}
          >
            {monitor.tabs[t]}
          </button>
        ))}
        {tab !== "account" && tab !== "appearance" && (
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="mono ml-auto cursor-pointer rounded-md border border-ink/20 bg-glass/70 px-2.5 py-1 text-[11px]"
          >
            {monitor.actions.refresh}
          </button>
        )}
      </div>
      <div className="p-4">
        {tab === "overview" && <Overview key={refreshKey} />}
        {tab === "visits" && <VisitsPanel refreshKey={refreshKey} />}
        {tab === "chats" && <ChatsPanel refreshKey={refreshKey} />}
        {tab === "logins" && <LoginsPanel refreshKey={refreshKey} />}
        {tab === "appearance" && <AppearancePanel />}
        {tab === "account" && <AccountPanel />}
      </div>
    </div>
  );
}

function Overview() {
  const { data, loading, error } = useAdminData(fetchOverview);
  if (error) return <p className="text-[12px] font-semibold text-danger">{error}</p>;
  if (loading || !data) return <p className="mono text-[12px] text-ink-muted">{monitor.actions.loading}</p>;
  return <OverviewPanel data={data} />;
}
