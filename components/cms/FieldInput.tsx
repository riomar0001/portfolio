"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import type { FieldDef } from "@/lib/cms/collections";
import { CURRENT_IMAGE_SUFFIX } from "@/lib/cms/form";
import { cms } from "@/lib/content";
import { cn } from "@/lib/cn";
import { interpolate } from "@/lib/format";
import { type CropperHandle, ImageCropper } from "./ImageCropper";

/** Image fields register an exporter here; the editor calls them on save to attach cropped files. */
export type ImageExporters = Map<string, () => Promise<Blob | null>>;
export const ImageExportContext = createContext<ImageExporters | null>(null);

const control =
  "w-full rounded-[10px] border border-field bg-glass/80 px-3 py-2 text-[14px] text-ink shadow-[inset_0_1px_2px_rgba(15,34,51,.06)] outline-none transition focus:border-azure focus:bg-glass focus:ring-2 focus:ring-azure/20";

/** Long-form fields span the full editor width; short ones share rows. */
export const isWideField = (field: FieldDef) =>
  ["textarea", "list", "pairs", "tags", "image"].includes(field.type);

interface FieldInputProps {
  field: FieldDef;
  defaultValue: string;
  error?: string;
}

export function FieldInput({ field, defaultValue, error }: FieldInputProps) {
  const id = useId();
  const labelEl = (
    <span className="flex items-baseline justify-between gap-2">
      <span className="text-[12px] font-semibold text-ink">
        {field.label}
        {field.required && <span className="text-danger"> *</span>}
      </span>
      {field.hint && <span className="text-[11px] text-ink-muted">{field.hint}</span>}
    </span>
  );

  return (
    <div className={cn("flex flex-col gap-1.5", isWideField(field) && "col-span-full")}>
      {field.type === "image" ? (
        <>
          {labelEl}
          <ImageField field={field} current={defaultValue} />
        </>
      ) : (
        <label htmlFor={id} className="flex flex-col gap-1.5">
          {labelEl}
          <Control id={id} field={field} defaultValue={defaultValue} />
        </label>
      )}
      {error && <span className="text-[12px] font-semibold text-danger">{error}</span>}
    </div>
  );
}

function Control({ id, field, defaultValue }: { id: string; field: FieldDef; defaultValue: string }) {
  switch (field.type) {
    case "textarea":
    case "list":
    case "pairs":
      return (
        <textarea
          id={id}
          name={field.name}
          defaultValue={defaultValue}
          rows={field.type === "textarea" ? 3 : 5}
          className={cn(control, "resize-y leading-[1.5]")}
        />
      );
    case "number":
      return <input id={id} name={field.name} type="number" min={0} defaultValue={defaultValue} className={cn(control, "max-w-32")} />;
    default:
      return (
        <input
          id={id}
          name={field.name}
          type={field.type === "url" ? "url" : field.type === "email" ? "email" : "text"}
          defaultValue={defaultValue}
          className={control}
        />
      );
  }
}

const ratioLabel = (aspect: number) => (Math.abs(aspect - 16 / 9) < 0.01 ? "16:9" : aspect === 1 ? "1:1" : aspect.toFixed(2));

/**
 * Pick (or drop) an image, then frame it in a fixed-aspect cropper. The
 * current image loads into the same cropper so it can be re-framed; if it
 * isn't touched, the existing file is kept.
 */
function ImageField({ field, current }: { field: FieldDef; current: string }) {
  const aspect = field.aspect ?? 16 / 9;
  const exporters = useContext(ImageExportContext);
  const cropper = useRef<CropperHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const src = picked ?? (current && !removed ? current : null);

  useEffect(() => {
    exporters?.set(field.name, async () => (src ? ((await cropper.current?.export()) ?? null) : null));
    return () => void exporters?.delete(field.name);
  }, [exporters, field.name, src]);

  // Revoke object URLs we created.
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked)), [picked]);

  const choose = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    setPicked(URL.createObjectURL(file));
    setRemoved(false);
  };

  const button = "mono cursor-pointer rounded-md border border-ink/15 bg-glass/80 px-2.5 py-1 text-[11px] hover:bg-glass";

  return (
    <div
      className={cn("flex flex-col gap-2 rounded-xl border border-dashed p-2.5 transition", dragOver ? "border-azure bg-azure/5" : "border-ink/15")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        choose(e.dataTransfer.files[0]);
      }}
    >
      {src ? (
        <ImageCropper key={src} ref={cropper} src={src} aspect={aspect} fresh={src === picked} />
      ) : (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg bg-glass/50 text-[12px] text-ink-muted hover:bg-glass/70"
          style={{ aspectRatio: String(aspect), maxWidth: aspect < 1.2 ? 320 : undefined }}
        >
          <span className="text-[22px]">＋</span>
          {cms.cropper.drop}
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={() => fileInput.current?.click()}>
          {src ? cms.cropper.replace : cms.cropper.choose}
        </button>
        {src && !field.required && (
          <button
            type="button"
            className={button}
            onClick={() => {
              setPicked(null);
              setRemoved(true);
            }}
          >
            {cms.cropper.remove}
          </button>
        )}
        <span className="mono ml-auto rounded bg-ink/5 px-1.5 py-0.5 text-[10px] text-ink-muted">
          {interpolate(cms.cropper.ratio, { ratio: ratioLabel(aspect) })}
        </span>
      </div>
      <span className="text-[11px] text-ink-muted">{src ? cms.editor.keepImage : cms.editor.imageHint}</span>

      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        className="hidden"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input type="hidden" name={field.name + CURRENT_IMAGE_SUFFIX} value={removed ? "" : current} />
    </div>
  );
}
