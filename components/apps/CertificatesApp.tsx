"use client";

import Image from "next/image";
import { AdminBar } from "@/components/cms/AdminBar";
import { ItemActions } from "@/components/cms/ItemActions";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { usePortfolio } from "@/context/PortfolioContext";
import { certificationsCopy } from "@/lib/content";

export function CertificatesApp() {
  const { certifications } = usePortfolio();

  return (
    <>
      <AdminBar entity="certifications" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3 p-5">
        {certifications.length === 0 && (
          <p className="mono text-[12px] text-ink-muted">{certificationsCopy.labels.empty}</p>
        )}
        {certifications.map((cert) => (
          <div key={cert.id} className="flex flex-col gap-2">
            <ExternalLink
              href={cert.href}
              className="flex flex-1 flex-col gap-2.5 rounded-xl border border-white/70 bg-white/50 p-3.5 shadow-tile transition-[translate,box-shadow] duration-150 hover:translate-x-0.5 hover:translate-y-0.5 hover:opacity-100 hover:shadow-tile-pressed"
            >
              {cert.badgeUrl ? (
                <span className="relative size-16 overflow-hidden rounded-xl">
                  <Image src={cert.badgeUrl} alt={`${cert.title} badge`} fill sizes="64px" className="object-contain" />
                </span>
              ) : (
                <span className="mono flex size-[52px] items-center justify-center rounded-full border border-white/70 bg-azure text-[12px] font-semibold text-paper">
                  {cert.short}
                </span>
              )}
              <span className="mono text-[10px] text-ink-muted uppercase">{cert.issuer}</span>
              <span className="text-[15px] leading-[1.2] font-bold">{cert.title}</span>
              <span className="text-[13px] leading-normal">{cert.description}</span>
              <span className="mono text-[11px] underline">{certificationsCopy.labels.view}</span>
            </ExternalLink>
            <ItemActions entity="certifications" item={cert} />
          </div>
        ))}
      </div>
    </>
  );
}
