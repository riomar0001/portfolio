import type { FieldDef } from "./collections";

/** Suffix of the hidden input carrying an image field's current URL. */
export const CURRENT_IMAGE_SUFFIX = "__current";

const lines = (v: string) =>
  v
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Stored value → the string shown in the editor input. */
export function toFormValue(field: FieldDef, value: unknown): string {
  if (value == null) return "";
  switch (field.type) {
    case "list":
      return (value as string[]).join("\n");
    case "tags":
      return (value as string[]).join(", ");
    case "pairs":
      return (value as { label: string; value: string }[]).map((p) => `${p.label} | ${p.value}`).join("\n");
    default:
      return String(value);
  }
}

/**
 * FormData → plain input object for the entity's zod schema. Image fields
 * return the uploaded `File` (if any) separately so the server can store it
 * and substitute the resulting URL.
 */
export function fromFormData(fields: FieldDef[], form: FormData) {
  const input: Record<string, unknown> = {};
  const uploads: Record<string, File> = {};

  for (const field of fields) {
    if (field.type === "image") {
      const file = form.get(field.name);
      if (file instanceof File && file.size > 0) uploads[field.name] = file;
      input[field.name] = String(form.get(field.name + CURRENT_IMAGE_SUFFIX) ?? "");
      continue;
    }

    const raw = String(form.get(field.name) ?? "");
    switch (field.type) {
      case "list":
        input[field.name] = lines(raw);
        break;
      case "tags":
        input[field.name] = raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        break;
      case "pairs":
        input[field.name] = lines(raw).map((line) => {
          const [label = "", ...rest] = line.split("|");
          return { label: label.trim(), value: rest.join("|").trim() };
        });
        break;
      default:
        input[field.name] = raw;
    }
  }
  return { input, uploads };
}
