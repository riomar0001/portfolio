"use client";

import { useRef } from "react";
import { LiquidGlass } from "@/components/ui/LiquidGlass";
import { useClock } from "@/hooks/useClock";
import { usePortfolio } from "@/context/PortfolioContext";
import { useCms } from "@/context/CmsContext";
import { visibleApps } from "@/lib/content";
import { AppIcon } from "./AppIcon";
import { Wordmark } from "./Wordmark";

/** Wide-screen layout: icon column on the left, clock and tagline widgets on the right. */
export function DesktopHome() {
  const { profile } = usePortfolio();
  const { isRoot } = useCms();
  const clock = useClock(profile.timeZone);
  const clockRef = useRef<HTMLDivElement>(null);
  const taglineRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <Wordmark className="bottom-24 left-[clamp(110px,9vw,150px)] text-[clamp(64px,11vw,200px)]" />

      <aside className="absolute top-[18px] right-[18px] z-5 flex flex-col items-end gap-3">
        <div
          ref={clockRef}
          data-widget=""
          className="relative rounded-[14px] border border-edge/70 bg-glass/(--glass-tint) px-[18px] py-3.5 text-right shadow-tile backdrop-blur-[18px] backdrop-saturate-160 glass-rim"
        >
          <div className="text-[44px] leading-none font-extrabold tracking-[-.04em] tabular-nums">{clock.big}</div>
          <div className="mono mt-1.5 text-[11px] text-ink-muted">
            {profile.location} · {profile.timeZoneLabel}
          </div>
          <LiquidGlass targetRef={clockRef} radius={14} bezel={18} />
        </div>
        <div
          ref={taglineRef}
          data-widget=""
          className="relative max-w-[260px] rounded-[14px] border border-edge/35 bg-[rgba(12,30,48,.55)] px-3.5 py-3 text-[13px] leading-[1.45] text-white shadow-tile backdrop-blur-[18px] glass-rim"
        >
          {profile.tagline}
          <LiquidGlass targetRef={taglineRef} radius={14} bezel={16} />
        </div>
      </aside>

      <nav className="absolute top-4 left-3.5 z-5 flex max-h-[calc(100%-120px)] flex-col flex-wrap gap-2.5">
        {visibleApps(isRoot).map((app) => (
          <AppIcon key={app.id} app={app} className="w-[84px]" />
        ))}
      </nav>
    </>
  );
}
