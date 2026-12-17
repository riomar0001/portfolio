"use server";

import { refresh, revalidateTag } from "next/cache";
import { z } from "zod";
import { collectionKeys, entities, entityKeys } from "@/lib/cms/collections";
import { fromFormData } from "@/lib/cms/form";
import { UnauthorizedError, requireAdmin } from "../auth";
import { glassSettingsSchema } from "@/lib/glass";
import { createEntry, deleteEntry, getEntryImages, saveGlassSettings, saveProfile, updateEntry } from "../cms/repository";
import { PORTFOLIO_TAG } from "../portfolio";
import { InvalidImageError, isStoredImage, removeImage, uploadImage } from "../storage";

export type ActionResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> };

// Server Actions are public HTTP endpoints: validate every argument, never trust the caller.
const entityArg = z.enum(entityKeys);
const collectionArg = z.enum(collectionKeys);
const idArg = z.string().regex(/^[a-z0-9]{8,40}$/i).nullable();

function failure(err: unknown): ActionResult {
  if (err instanceof UnauthorizedError) return { ok: false, error: "Not authorized. Run `sudo su` again." };
  if (err instanceof InvalidImageError) return { ok: false, error: err.message };
  if (typeof err === "object" && err && "code" in err && err.code === "P2002") {
    return { ok: false, error: "That value is already used by another entry (e.g. the slug)." };
  }
  if (typeof err === "object" && err && "code" in err && err.code === "P2025") {
    return { ok: false, error: "That entry no longer exists." };
  }
  console.error("[cms]", err);
  return { ok: false, error: "Something went wrong on the server." };
}

function publish() {
  // Expire immediately (read-your-own-writes), then refresh the admin's router.
  revalidateTag(PORTFOLIO_TAG, { expire: 0 });
  refresh();
}

/** Create (id = null) or update an entry, or save the profile. */
export async function saveEntity(entity: string, id: string | null, form: FormData): Promise<ActionResult> {
  const uploaded: string[] = [];
  try {
    await requireAdmin();
    const key = entityArg.parse(entity);
    const entryId = idArg.parse(key === "profile" ? null : id);
    const def = entities[key];

    const { input, uploads } = fromFormData(def.fields, form);
    for (const [field, file] of Object.entries(uploads)) {
      const url = await uploadImage(file, def.folder);
      uploaded.push(url);
      input[field] = url;
    }

    // Images may only reference our own bucket (next/image is locked to it too).
    for (const field of def.fields) {
      const value = input[field.name];
      if (field.type === "image" && typeof value === "string" && value && !isStoredImage(value)) {
        throw new InvalidImageError("Images must be uploaded through the editor.");
      }
    }

    const parsed = def.schema.safeParse(input);
    if (!parsed.success) {
      await Promise.all(uploaded.map(removeImage));
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
    }
    const data = parsed.data as Record<string, unknown>;

    const previousImages = await getEntryImages(key, entryId);
    if (key === "profile") await saveProfile(data);
    else if (entryId) await updateEntry(key, entryId, data);
    else await createEntry(key, data);

    // Drop files that were replaced by this save.
    const kept = new Set(Object.values(data));
    await Promise.all(previousImages.filter((url) => !kept.has(url)).map(removeImage));

    publish();
    return { ok: true };
  } catch (err) {
    await Promise.all(uploaded.map(removeImage));
    return failure(err);
  }
}

export async function deleteEntity(entity: string, id: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const key = collectionArg.parse(entity);
    const entryId = z.string().regex(/^[a-z0-9]{8,40}$/i).parse(id);
    const images = await getEntryImages(key, entryId);
    await deleteEntry(key, entryId);
    await Promise.all(images.map(removeImage));
    publish();
    return { ok: true };
  } catch (err) {
    return failure(err);
  }
}

export async function saveGlass(input: unknown): Promise<ActionResult> {
  try {
    await requireAdmin();
    const parsed = glassSettingsSchema.strict().safeParse(input);
    if (!parsed.success) return { ok: false, error: "Those glass settings are out of range." };
    await saveGlassSettings(parsed.data);
    publish();
    return { ok: true };
  } catch (err) {
    return failure(err);
  }
}
