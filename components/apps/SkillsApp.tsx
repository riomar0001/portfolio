"use client";

import { useState } from "react";
import { AdminBar } from "@/components/cms/AdminBar";
import { ItemActions } from "@/components/cms/ItemActions";
import { usePortfolio } from "@/context/PortfolioContext";
import { cms } from "@/lib/content";
import { cn } from "@/lib/cn";

export function SkillsApp() {
  const { skills } = usePortfolio();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const index = Math.max(0, skills.findIndex((c) => c.id === selectedId));
  const category = skills[index];

  return (
    <>
      <AdminBar entity="skills" />
      <div className="p-5">
        {!category ? (
          <p className="mono text-[12px] text-ink-muted">{cms.empty.skills}</p>
        ) : (
          <>
            <div className="mb-[18px] flex flex-wrap gap-1.5" role="tablist">
              {skills.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  onClick={() => setSelectedId(c.id)}
                  className={cn(
                    "flex cursor-pointer gap-1.5 rounded-full border border-white/70 px-3 py-[7px] text-[13px] font-semibold",
                    i === index ? "bg-ink text-paper" : "bg-white/50 text-ink",
                  )}
                >
                  {c.name}
                  <span className="mono text-[11px] opacity-70">{c.items.length}</span>
                </button>
              ))}
            </div>
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[28px] font-bold tracking-[-.02em]">{category.name}</h3>
              <ItemActions entity="skills" item={category} />
            </div>
            <ul className="flex flex-wrap gap-2">
              {category.items.map((item) => (
                <li
                  key={item}
                  className="rounded-[10px] border border-white/70 bg-white/50 px-3.5 py-[9px] text-[14px] font-medium shadow-tile"
                >
                  {item}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
