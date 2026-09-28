"use client";

import { AdminBar } from "@/components/cms/AdminBar";
import { ItemActions } from "@/components/cms/ItemActions";
import { usePortfolio } from "@/context/PortfolioContext";
import { cms } from "@/lib/content";

export function ExperienceApp() {
  const { experience } = usePortfolio();

  return (
    <>
      <AdminBar entity="experience" />
      <div className="flex flex-col gap-3.5 p-5">
        {experience.length === 0 && <p className="mono text-[12px] text-ink-muted">{cms.empty.experience}</p>}
        {experience.map((job) => (
          <article key={job.id} className="overflow-hidden rounded-xl border border-white/70">
            <header className="flex flex-wrap justify-between gap-x-4 gap-y-1.5 border-b border-white/70 bg-white/30 px-3.5 py-3">
              <h3 className="text-[18px] font-bold tracking-[-.01em]">{job.role}</h3>
              <span className="mono text-[11px] text-ink-muted">{job.period}</span>
            </header>
            <div className="flex flex-col gap-2 px-3.5 py-3">
              <span className="mono text-[11px]">{job.org}</span>
              {job.points.map((point, i) => (
                <p key={i} className="border-l-2 border-azure pl-3.5 text-[14px] leading-[1.55] text-pretty">
                  {point}
                </p>
              ))}
              <ItemActions entity="experience" item={job} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
