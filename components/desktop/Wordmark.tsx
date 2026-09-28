"use client";

import { usePortfolio } from "@/context/PortfolioContext";
import { cn } from "@/lib/cn";

/** Giant outlined name in the corner of the wallpaper. */
export function Wordmark({ className, stroke = 1.5 }: { className?: string; stroke?: number }) {
  const { profile } = usePortfolio();
  return (
    <div
      data-wordmark=""
      aria-hidden
      className={cn(
        "pointer-events-none absolute leading-[.85] font-extrabold tracking-[-.05em] text-transparent select-none",
        className,
      )}
      style={{ WebkitTextStroke: `${stroke}px rgba(255,255,255,.95)` }}
    >
      {profile.wordmark.map((word, i) => (
        <span key={word}>
          {i > 0 && <br />}
          {word}
        </span>
      ))}
    </div>
  );
}
