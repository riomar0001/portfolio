"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

export function TypingIndicator() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        "[data-tdot]",
        { y: 0, opacity: 0.4 },
        { y: -4, opacity: 1, duration: 0.35, stagger: 0.12, repeat: -1, yoyo: true, ease: "sine.inOut" },
      );
    },
    { scope: ref },
  );

  return (
    <div
      ref={ref}
      className="flex gap-[5px] self-start rounded-[16px_16px_16px_4px] border border-white/70 bg-white/60 px-3.5 py-[13px]"
    >
      {[0, 1, 2].map((i) => (
        <span key={i} data-tdot="" className="size-[7px] rounded-full bg-azure" />
      ))}
    </div>
  );
}
