"use client";

import { useId, useRef, useState, useTransition } from "react";
import { type EditorTarget, useCms } from "@/context/CmsContext";
import { usePortfolio } from "@/context/PortfolioContext";
import { collectionData, entities } from "@/lib/cms/collections";
import { toFormValue } from "@/lib/cms/form";
import { cms } from "@/lib/content";
import { interpolate } from "@/lib/format";
import { gsap, useGSAP } from "@/lib/gsap";
import { type ActionResult, saveEntity } from "@/server/actions/cms";
import { FieldInput, ImageExportContext, type ImageExporters } from "./FieldInput";

/**
 * Add / edit form rendered inside the app's own window (it replaces the app
 * view until saved or cancelled). Header and footer stay pinned while the
 * fields scroll.
 */
export function EditorPanel({ target }: { target: EditorTarget }) {
  const { closeEditor } = useCms();
  const content = usePortfolio();
  const def = entities[target.entity];
  const formId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [exporters] = useState<ImageExporters>(() => new Map());
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  useGSAP(() => {
    gsap.from(rootRef.current, { opacity: 0, y: 14, duration: 0.35, ease: "power3.out" });
  });

  const values = (target.item ?? {}) as Record<string, unknown>;
  const isNew = !values.id && target.entity !== "profile";
  const nextSortOrder = target.entity === "profile" ? 0 : (content[collectionData[target.entity]] as unknown[]).length;
  const valueOf = (name: string) => {
    const field = def.fields.find((f) => f.name === name)!;
    if (name === "sortOrder" && values.sortOrder === undefined) return String(nextSortOrder);
    return toFormValue(field, values[name]);
  };

  const submit = (form: FormData) =>
    startTransition(async () => {
      // Attach cropped images (only for images the user actually changed).
      for (const [name, exportImage] of exporters) {
        const blob = await exportImage();
        if (blob) form.set(name, new File([blob], `${name}.${blob.type.split("/")[1] ?? "webp"}`, { type: blob.type }));
      }
      const res = await saveEntity(target.entity, (values.id as string | undefined) ?? null, form);
      if (res.ok) closeEditor();
      else setResult(res);
    });

  const title = interpolate(isNew ? cms.editor.create : cms.editor.update, { item: def.item });
  const fieldErrors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const saveButton = (
    <button
      type="submit"
      form={formId}
      disabled={pending}
      className="cursor-pointer rounded-[10px] bg-azure px-4 py-1.5 text-[13px] font-semibold text-white shadow-tile transition hover:brightness-110 disabled:opacity-60"
    >
      {pending ? cms.actions.saving : cms.actions.save}
    </button>
  );

  return (
    <div ref={rootRef} className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/70 bg-white/65 px-4 py-2.5 backdrop-blur-xl">
        <button
          type="button"
          onClick={closeEditor}
          className="mono cursor-pointer rounded-md px-1.5 py-1 text-[12px] text-ink-muted hover:bg-ink/5 hover:text-ink"
        >
          {cms.actions.back}
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="mono rounded bg-ink px-1.5 py-px text-[10px] text-sky">{cms.badge}</span>
          <h3 className="truncate text-[15px] font-bold tracking-[-.01em] first-letter:uppercase">{title}</h3>
        </div>
        {saveButton}
      </header>

      <ImageExportContext value={exporters}>
        <form id={formId} action={submit} className="flex-1">
          <fieldset
            disabled={pending}
            className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-4 gap-y-4 p-5 disabled:opacity-70"
          >
            {def.fields.map((field) => (
              <FieldInput key={field.name} field={field} defaultValue={valueOf(field.name)} error={fieldErrors[field.name]} />
            ))}
          </fieldset>
        </form>
      </ImageExportContext>

      <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-white/70 bg-white/65 px-4 py-2.5 backdrop-blur-xl">
        {result && !result.ok && (
          <span role="alert" className="mr-auto text-[12px] font-semibold text-alert">
            {interpolate(cms.editor.error, { message: result.error })}
          </span>
        )}
        <button
          type="button"
          onClick={closeEditor}
          className="cursor-pointer rounded-[10px] border border-ink/10 bg-white/80 px-4 py-1.5 text-[13px] font-semibold hover:bg-white"
        >
          {cms.actions.cancel}
        </button>
        {saveButton}
      </footer>
    </div>
  );
}
