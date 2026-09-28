"use client";

import Image from "next/image";
import { AdminBar } from "@/components/cms/AdminBar";
import { usePortfolio } from "@/context/PortfolioContext";
import { cn } from "@/lib/cn";

export function AboutApp() {
  const { profile } = usePortfolio();

  return (
    <>
      <AdminBar entity="profile" item={profile} />
      <div className="p-5">
        <div className="mb-[18px] flex flex-wrap items-center gap-[18px]">
          <div className="relative size-24 flex-none overflow-hidden rounded-[18px] border border-white/70 shadow-tile">
            <Image src={profile.photoUrl} alt={profile.name} fill sizes="96px" className="object-cover" />
          </div>
          <div className="flex-[1_1_220px]">
            <h2 className="text-[30px] leading-none font-bold tracking-[-.02em]">{profile.name}</h2>
            <div className="mono mt-2 text-[12px] text-ink-muted">
              {profile.role} · {profile.location}
            </div>
            <div className="mono mt-2.5 inline-flex items-center gap-2 rounded-full border border-white/70 bg-sky px-2.5 py-[5px] text-[11px]">
              <span className="size-[7px] rounded-full bg-ink" />
              {profile.availability}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 text-[15px] leading-[1.6] text-pretty">
          {profile.bio.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>

        {profile.facts.length > 0 && (
          <dl className="mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] overflow-hidden rounded-[10px] border border-white/70">
            {profile.facts.map((fact, i) => (
              <div
                key={`${fact.label}-${i}`}
                className={cn("px-3 py-2.5", i < profile.facts.length - 1 && "border-r border-white/70")}
              >
                <dt className="mono text-[10px] text-ink-muted uppercase">{fact.label}</dt>
                <dd className="mt-1 text-[14px] font-semibold">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </>
  );
}
