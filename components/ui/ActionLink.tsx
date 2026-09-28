import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ExternalLink } from "./ExternalLink";

const tones = {
  sky: "bg-sky text-ink",
  azure: "bg-azure text-paper",
};

/** Raised call-to-action link that "presses in" on hover. */
export function ActionLink({ href, tone = "sky", children }: { href: string; tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <ExternalLink
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[10px] border border-white/70 px-4 py-2.5 text-[14px] font-semibold shadow-tile transition-[translate,box-shadow] duration-150",
        "hover:translate-x-0.5 hover:translate-y-0.5 hover:opacity-100 hover:shadow-tile-pressed",
        tones[tone],
      )}
    >
      {children}
    </ExternalLink>
  );
}
