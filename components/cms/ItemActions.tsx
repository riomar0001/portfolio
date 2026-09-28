"use client";

import { useState, useTransition } from "react";
import { useCms } from "@/context/CmsContext";
import { useCurrentWindow } from "@/context/CurrentWindowContext";
import type { CollectionKey } from "@/lib/cms/collections";
import { cms } from "@/lib/content";
import { cn } from "@/lib/cn";
import { deleteEntity } from "@/server/actions/cms";

interface ItemActionsProps {
  entity: CollectionKey;
  item: { id: string };
  className?: string;
}

/** Edit / two-step delete controls for one entry. Only rendered in root mode. */
export function ItemActions({ entity, item, className }: ItemActionsProps) {
  const { isRoot, openEditor } = useCms();
  const windowId = useCurrentWindow();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!isRoot) return null;

  const remove = () =>
    startTransition(async () => {
      const res = await deleteEntity(entity, item.id);
      if (!res.ok) setError(res.error);
      setConfirming(false);
    });

  const button = "cursor-pointer rounded-md border border-ink/20 bg-glass/70 px-2 py-0.5 disabled:opacity-50";

  return (
    <div className={cn("mono flex flex-wrap items-center gap-1.5 text-[11px]", className)}>
      <button type="button" className={button} onClick={() => openEditor({ entity, item, windowId })} disabled={pending}>
        {cms.actions.edit}
      </button>
      <button
        type="button"
        className={cn(button, confirming && "border-danger bg-danger text-paper")}
        onClick={() => (confirming ? remove() : setConfirming(true))}
        onBlur={() => setConfirming(false)}
        disabled={pending}
      >
        {confirming ? cms.actions.confirmDelete : cms.actions.delete}
      </button>
      {error && <span className="text-danger">{error}</span>}
    </div>
  );
}
