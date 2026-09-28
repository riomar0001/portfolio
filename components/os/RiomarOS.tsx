"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import type { PortfolioContent } from "@/types/portfolio";
import { BootScreen } from "./BootScreen";

// The session reads the viewport and drives GSAP, so it only renders in the
// browser. The boot screen is server-rendered and covers the page meanwhile.
const Session = dynamic(() => import("./Session").then((m) => m.Session), { ssr: false });

export function RiomarOS({ content }: { content: PortfolioContent }) {
  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={rootRef} className="relative h-screen w-full overflow-hidden bg-desk font-sans text-ink">
      <BootScreen />
      <Session rootRef={rootRef} content={content} />
    </div>
  );
}
