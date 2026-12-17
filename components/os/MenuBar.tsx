"use client";

import { useRef } from "react";
import { useWindowManager } from "@/context/WindowManagerContext";
import { useClock } from "@/hooks/useClock";
import { useTheme } from "@/hooks/useTheme";
import { usePortfolio } from "@/context/PortfolioContext";
import { LiquidGlass } from "@/components/ui/LiquidGlass";
import { site } from "@/lib/content";
import { gsap, useGSAP } from "@/lib/gsap";

export function MenuBar() {
  const { isMobile, openWindow } = useWindowManager();
  const { profile } = usePortfolio();
  const clock = useClock(profile.timeZone);
  const pulseRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const { theme, toggle } = useTheme();
  const themeLabel = theme === "dark" ? site.themeToggle.toLight : site.themeToggle.toDark;

  useGSAP(() => {
    gsap.to(pulseRef.current, { scale: 1.8, opacity: 0.3, duration: 0.8, repeat: -1, yoyo: true, ease: "sine.inOut" });
  });

  return (
    <header
      ref={barRef}
      data-menubar=""
      className="mono absolute inset-x-0 top-0 z-150 flex h-[34px] items-center justify-between gap-4 border-b border-edge/70 bg-glass/(--glass-tint) px-3.5 text-[12px] backdrop-blur-[18px] backdrop-saturate-160 glass-rim"
    >
      <nav className="flex min-w-0 items-center gap-[18px]">
        <span className="flex items-center gap-2 font-semibold">
          <span className="flex size-[18px] items-center justify-center rounded-[5px] border border-edge/70 bg-sky text-[8px]">
            {site.brand.glyph}
          </span>
          {site.brand.name}
        </span>
        {!isMobile &&
          site.menubar.links.map((link) => (
            <button
              key={link.app}
              type="button"
              onClick={(e) => openWindow(link.app, e.currentTarget)}
              className="cursor-pointer hover:underline"
            >
              {link.label}
            </button>
          ))}
      </nav>
      <div className="flex items-center gap-4 whitespace-nowrap">
        <span className="flex items-center gap-1.5">
          <span ref={pulseRef} className="size-[7px] rounded-full bg-azure" />
          {site.menubar.status}
        </span>
        <button
          type="button"
          onClick={toggle}
          aria-label={themeLabel}
          title={themeLabel}
          className="flex size-6 cursor-pointer items-center justify-center rounded-md text-[14px] leading-none hover:bg-glass/60"
        >
          <span aria-hidden>{theme === "dark" ? "☀" : "☾"}</span>
        </button>
        <span>{clock.menu}</span>
      </div>
      <LiquidGlass targetRef={barRef} radius={0} bezel={12} thickness={14} blur={6} />
    </header>
  );
}
