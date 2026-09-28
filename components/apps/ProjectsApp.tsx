"use client";

import Image from "next/image";
import { useState } from "react";
import { AdminBar } from "@/components/cms/AdminBar";
import { ItemActions } from "@/components/cms/ItemActions";
import { ActionLink } from "@/components/ui/ActionLink";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { usePortfolio } from "@/context/PortfolioContext";
import { projectsCopy } from "@/lib/content";
import { cn } from "@/lib/cn";
import { ordinal } from "@/lib/format";

export function ProjectsApp() {
  const { projects } = usePortfolio();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Fall back to the first project if the selection was deleted.
  const index = Math.max(0, projects.findIndex((p) => p.id === selectedId));
  const project = projects[index];
  const total = String(projects.length).padStart(2, "0");

  return (
    <>
      <AdminBar entity="projects" />
      <div className="flex min-h-full flex-wrap">
        <div className="flex flex-[1_1_200px] flex-col gap-1.5 border-r border-white/70 bg-white/30 p-2.5">
          {projects.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={cn(
                "flex cursor-pointer items-baseline gap-2.5 rounded-[10px] px-3 py-2.5 text-left transition-colors duration-200",
                i === index ? "bg-ink text-paper" : "bg-transparent text-ink",
              )}
            >
              <span className="mono text-[11px]">{ordinal(i)}</span>
              <span className="text-[14px] leading-[1.25] font-semibold">{p.slug}</span>
            </button>
          ))}
          <div className="mono mt-auto flex flex-col gap-1.5 px-1 pt-2 pb-0.5 text-[11px]">
            {projectsCopy.links.map((link) => (
              <ExternalLink key={link.href} href={link.href} className="underline">
                {link.label}
              </ExternalLink>
            ))}
          </div>
        </div>

        {project ? (
          <article className="flex min-w-0 flex-[2.4_1_320px] flex-col gap-3.5 p-[18px]">
            <div className="relative aspect-video w-full max-w-[420px] overflow-hidden rounded-[10px] border border-white/70 shadow-tile">
              <Image src={project.imageUrl} alt={project.title} fill sizes="420px" className="object-cover" />
            </div>
            <div className="mono flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
              <span>
                {ordinal(index)} / {total}
              </span>
              <ItemActions entity="projects" item={project} />
            </div>
            <h3 className="text-[24px] leading-[1.1] font-bold tracking-[-.02em] text-balance">{project.title}</h3>
            <p className="text-[14px] leading-[1.6] text-pretty">{project.description}</p>
            <div className="flex flex-wrap gap-1.5">
              {project.tags.map((tag) => (
                <span key={tag} className="mono rounded-full border border-white/70 px-2.5 py-[5px] text-[11px]">
                  {tag}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <ActionLink href={project.github}>{projectsCopy.labels.github}</ActionLink>
              {project.demo && (
                <ActionLink href={project.demo} tone="azure">
                  {projectsCopy.labels.demo}
                </ActionLink>
              )}
            </div>
          </article>
        ) : (
          <p className="mono flex-[2.4_1_320px] p-[18px] text-[12px] text-ink-muted">{projectsCopy.labels.empty}</p>
        )}
      </div>
    </>
  );
}
