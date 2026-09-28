"use client";

import { AdminBar } from "@/components/cms/AdminBar";
import { ItemActions } from "@/components/cms/ItemActions";
import { ActionLink } from "@/components/ui/ActionLink";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { usePortfolio } from "@/context/PortfolioContext";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { cms, contactCopy } from "@/lib/content";

export function ContactApp() {
  const { profile, socials } = usePortfolio();
  const { copied, copy } = useCopyToClipboard();

  return (
    <>
      <AdminBar entity="profile" item={profile} />
      <div className="p-5">
        <h2 className="mb-[18px] text-[38px] leading-none font-bold tracking-[-.03em]">{contactCopy.heading}</h2>
        <div className="mono mb-1.5 text-[12px] text-ink-muted">{contactCopy.emailLabel}</div>
        <a
          href={`mailto:${profile.email}`}
          className="mb-4 block text-[20px] font-semibold break-all underline decoration-[1.5px]"
        >
          {profile.email}
        </a>
        <div className="mb-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => copy(profile.email)}
            className="cursor-pointer rounded-[10px] border border-white/70 bg-sky px-4 py-2.5 text-[14px] font-semibold shadow-tile"
          >
            {copied ? contactCopy.labels.copied : contactCopy.labels.copy}
          </button>
          <ActionLink href={profile.ctaHref} tone="azure">
            {profile.ctaLabel}
          </ActionLink>
        </div>
        <div className="mono flex flex-wrap gap-4 border-t-[1.5px] border-dashed border-ink pt-3.5 text-[12px]">
          {socials.length === 0 && <span className="text-ink-muted">{cms.empty.socials}</span>}
          {socials.map((s) => (
            <span key={s.id} className="flex flex-col gap-1">
              {s.href.startsWith("mailto:") ? (
                <a href={s.href} className="underline">
                  {s.label}
                </a>
              ) : (
                <ExternalLink href={s.href} className="underline">
                  {s.label}
                </ExternalLink>
              )}
              <ItemActions entity="socials" item={s} />
            </span>
          ))}
        </div>
      </div>
      <AdminBar entity="socials" className="border-t border-b-0" />
    </>
  );
}
