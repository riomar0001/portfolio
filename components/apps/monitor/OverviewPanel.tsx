"use client";

import { useState } from "react";
import { monitor } from "@/lib/content";
import { interpolate } from "@/lib/format";
import type { Count, Overview } from "@/types/activity";

const o = monitor.overview;

export function OverviewPanel({ data }: { data: Overview }) {
  const t = data.totals;
  const tiles: [string, number][] = [
    [o.visits24h, t.visits24h],
    [o.visits7d, t.visits7d],
    [o.visits30d, t.visits30d],
    [o.unique30d, t.uniqueVisitors30d],
    [o.appOpens30d, t.appOpens30d],
    [o.chatSessions30d, t.chatSessions30d],
    [o.chats30d, t.chats30d],
    [o.blocked30d, t.blockedChats30d],
    [o.failedLogins7d, t.failedLogins7d],
  ];
  const label = (map: Record<string, string>) => (c: Count) => ({ ...c, label: map[c.label] ?? c.label });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
        {tiles.map(([name, value]) => (
          <div key={name} className="rounded-xl border border-white/70 bg-white/50 px-3 py-2.5">
            <div className="mono text-[10px] text-ink-muted uppercase">{name}</div>
            <div className="text-[26px] leading-tight font-extrabold tracking-[-.03em] tabular-nums">
              {value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <DailyBars daily={data.daily} />

      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
        <TopList title={o.apps} items={data.apps} />
        <TopList title={o.countries} items={data.countries} />
        <TopList title={o.browsers} items={data.browsers} />
        <TopList title={o.os} items={data.os} />
        <TopList title={o.devices} items={data.devices} />
        <TopList title={o.outcomes} items={data.outcomes.map(label(monitor.outcomes))} />
      </div>

      <p className="mono text-[11px] text-ink-muted">{interpolate(o.retention, { days: String(data.retentionDays) })}</p>
    </div>
  );
}

/** Single-series column chart (visits per day) with a per-bar hover tooltip. */
function DailyBars({ daily }: { daily: Overview["daily"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...daily.map((d) => d.visits));
  const short = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const active = hover === null ? null : daily[hover];

  return (
    <figure className="rounded-xl border border-white/70 bg-white/50 p-3">
      <figcaption className="mono mb-2 flex justify-between text-[11px] text-ink-muted">
        <span>{o.dailyTitle}</span>
        <span className="tabular-nums">max {max}</span>
      </figcaption>
      <div className="relative">
        {active && (
          <div
            role="status"
            className="mono pointer-events-none absolute -top-1 z-10 -translate-x-1/2 -translate-y-full rounded-md bg-ink px-2 py-1 text-[11px] whitespace-nowrap text-paper"
            style={{ left: `${((hover! + 0.5) / daily.length) * 100}%` }}
          >
            {interpolate(o.dailyTooltip, {
              day: short(active.day),
              visits: String(active.visits),
              chats: String(active.chats),
            })}
          </div>
        )}
        <div className="flex h-28 items-end gap-0.5 border-b border-ink/25" onMouseLeave={() => setHover(null)}>
          {daily.map((d, i) => (
            <div
              key={d.day}
              className="flex h-full flex-1 cursor-default items-end"
              onMouseEnter={() => setHover(i)}
              aria-label={`${short(d.day)}: ${d.visits} visits`}
            >
              <div
                className={`w-full rounded-t-[4px] bg-azure transition-opacity ${hover !== null && hover !== i ? "opacity-50" : ""}`}
                style={{ height: `${(d.visits / max) * 100}%`, minHeight: d.visits ? 2 : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="mono mt-1 flex justify-between text-[10px] text-ink-muted">
          <span>{daily[0] && short(daily[0].day)}</span>
          <span>{daily.at(-1) && short(daily.at(-1)!.day)}</span>
        </div>
      </div>
    </figure>
  );
}

/** Top-N as labelled horizontal bars; values are printed, so color is never the only cue. */
function TopList({ title, items }: { title: string; items: Count[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="rounded-xl border border-white/70 bg-white/50 p-3">
      <h4 className="mono mb-2 text-[11px] text-ink-muted uppercase">{title}</h4>
      {items.length === 0 ? (
        <p className="mono text-[11px] text-ink-muted">{o.empty}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {items.map((item) => (
            <li key={item.label} className="text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="truncate">{item.label}</span>
                <span className="font-semibold tabular-nums">{item.count}</span>
              </div>
              <div className="mt-0.5 h-1.5 rounded-full bg-ink/10">
                <div className="h-full rounded-full bg-azure" style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
