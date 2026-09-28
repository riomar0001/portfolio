"use client";

import Image from "next/image";
import { AdminBar } from "@/components/cms/AdminBar";
import { ItemActions } from "@/components/cms/ItemActions";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { usePortfolio } from "@/context/PortfolioContext";
import { awardsCopy } from "@/lib/content";

export function AwardsApp() {
  const { awards } = usePortfolio();

  return (
    <>
      <AdminBar entity="awards" />
      <div className="flex flex-col gap-3 p-5">
        {awards.length === 0 && <p className="mono text-[12px] text-ink-muted">{awardsCopy.labels.empty}</p>}
        {awards.map((award) => (
          <article key={award.id} className="flex flex-wrap gap-3.5 rounded-xl border border-edge/70 bg-glass/50 p-3">
            <div className="relative aspect-video flex-[0_0_132px] self-start overflow-hidden rounded-lg border border-edge/70 bg-linear-135 from-[#e6f6ff] to-[#38b6ff]">
              {award.imageUrl ? (
                <Image src={award.imageUrl} alt={award.title} fill sizes="132px" className="object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-[30px] font-extrabold text-navy">
                  {award.placeholder}
                </div>
              )}
            </div>
            <div className="flex flex-[1_1_260px] flex-col gap-1.5">
              <span className="mono text-[11px] text-ink-muted">
                {award.date} · {award.org}
              </span>
              <h3 className="text-[16px] leading-[1.2] font-bold">{award.title}</h3>
              <p className="text-[13px] leading-[1.55] text-pretty">{award.description}</p>
              {award.href && (
                <ExternalLink href={award.href} className="mono text-[11px] underline">
                  {awardsCopy.labels.view}
                </ExternalLink>
              )}
              <ItemActions entity="awards" item={award} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
