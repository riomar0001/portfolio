import Image from "next/image";
import type { Ref } from "react";
import { usePortfolio } from "@/context/PortfolioContext";
import { cn } from "@/lib/cn";
import type { DesktopApp } from "@/types/content";

const sizes = {
  md: { box: "size-[52px] rounded-[14px] text-[17px]", px: 52 },
  // Dock tiles grow upwards when magnified.
  sm: { box: "size-[44px] origin-bottom rounded-[12px] text-[15px]", px: 44 },
};

/** The rounded app icon used on the desktop, the mobile grid and the dock. */
export function AppTile({ app, size = "md", ref }: { app: DesktopApp; size?: keyof typeof sizes; ref?: Ref<HTMLDivElement> }) {
  const { profile } = usePortfolio();
  const s = sizes[size];
  return (
    <div
      ref={ref}
      data-tile=""
      className={cn(
        "mono relative flex items-center justify-center overflow-hidden border border-white/70 font-semibold shadow-tile",
        s.box,
      )}
      style={{ background: app.bg, color: app.fg }}
    >
      {app.photo ? (
        <Image src={profile.photoUrl} alt="" fill sizes={`${s.px}px`} className="object-cover object-[center_20%]" />
      ) : (
        <span>{app.glyph}</span>
      )}
    </div>
  );
}
