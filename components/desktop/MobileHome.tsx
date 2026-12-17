"use client";

import { useRef } from "react";
import { LiquidGlass } from "@/components/ui/LiquidGlass";
import { useClock } from "@/hooks/useClock";
import { usePortfolio } from "@/context/PortfolioContext";
import { useCms } from "@/context/CmsContext";
import { visibleApps } from "@/lib/content";
import { AppIcon } from "./AppIcon";
import { Wordmark } from "./Wordmark";

/** Phone layout: name + clock card over a 4-column icon grid. */
export function MobileHome() {
  const { profile } = usePortfolio();
  const { isRoot } = useCms();
  const clock = useClock(profile.timeZone);
  const cardRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <Wordmark className="bottom-[22px] left-4 text-[22vw]" stroke={1.2} />

      <div className="absolute inset-x-0 top-0 z-5 flex flex-col gap-[18px] p-3.5">
        <div
          ref={cardRef}
          data-widget=""
          className="relative flex items-center justify-between gap-3 rounded-2xl border border-edge/70 bg-glass/(--glass-tint) px-4 py-3.5 shadow-tile backdrop-blur-[18px] backdrop-saturate-160 glass-rim"
        >
          <div>
            <div className="text-[20px] leading-[1.05] font-extrabold tracking-[-.02em]">{profile.name}</div>
            <div className="mono mt-1 text-[11px] text-ink-muted">
              {profile.role} · {profile.city}
            </div>
          </div>
          <div className="text-[30px] leading-none font-extrabold tracking-[-.04em] tabular-nums">{clock.big}</div>
          <LiquidGlass targetRef={cardRef} radius={16} bezel={18} />
        </div>

        <nav className="grid grid-cols-4 gap-x-1.5 gap-y-3.5">
          {visibleApps(isRoot).map((app) => (
            <AppIcon key={app.id} app={app} className="min-w-0" />
          ))}
        </nav>
      </div>
    </>
  );
}
