"use client";

import { useCms } from "@/context/CmsContext";
import { useCurrentWindow } from "@/context/CurrentWindowContext";
import type { EntityKey } from "@/lib/cms/collections";
import { cms } from "@/lib/content";
import { cn } from "@/lib/cn";

interface AdminBarProps {
  entity: EntityKey;
  /** For the profile singleton: the current values to edit. Omit for "add new" in a collection. */
  item?: object;
  className?: string;
}

/** Root-mode strip at the top of an app: add an entry, or edit the profile. Hidden otherwise. */
export function AdminBar({ entity, item, className }: AdminBarProps) {
  const { isRoot, openEditor } = useCms();
  const windowId = useCurrentWindow();
  if (!isRoot) return null;

  return (
    <div
      className={cn(
        "mono flex items-center justify-between gap-3 border-b border-dashed border-ink/30 bg-ink/5 px-5 py-2 text-[11px]",
        className,
      )}
    >
      <span className="rounded bg-ink px-1.5 py-px text-sky">{cms.badge}</span>
      <button
        type="button"
        onClick={() => openEditor({ entity, item, windowId })}
        className="cursor-pointer rounded-md bg-ink px-2.5 py-1 text-paper hover:bg-azure hover:text-white"
      >
        {entity === "profile" ? cms.actions.editProfile : cms.actions.add}
      </button>
    </div>
  );
}
