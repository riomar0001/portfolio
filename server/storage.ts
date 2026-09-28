import "server-only";
import { randomUUID } from "node:crypto";
import { supabaseAdminEnv } from "./env";
import { createSupabaseAdminClient } from "./supabase";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Detect the real image type from magic bytes — the browser-supplied MIME type is not trusted. */
function sniffImage(bytes: Uint8Array): { ext: string; mime: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (ascii(0, 4) === "GIF8") return { ext: "gif", mime: "image/gif" };
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) return { ext: "avif", mime: "image/avif" };
  return null;
}

export class InvalidImageError extends Error {}

/** Uploads an image to the public bucket under `folder/` and returns its public URL. */
export async function uploadImage(file: File, folder: string): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new InvalidImageError("Image is larger than 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) throw new InvalidImageError("Unsupported image format.");

  const { SUPABASE_STORAGE_BUCKET: bucket } = supabaseAdminEnv();
  const path = `${folder}/${randomUUID()}.${type.ext}`;
  const storage = createSupabaseAdminClient().storage.from(bucket);

  const { error } = await storage.upload(path, bytes, {
    contentType: type.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return storage.getPublicUrl(path).data.publicUrl;
}

function publicPrefix() {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_STORAGE_BUCKET: bucket } = supabaseAdminEnv();
  return `${NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/`;
}

/** True when a URL points into our public bucket (the only image source the site renders). */
export function isStoredImage(url: string): boolean {
  return url.startsWith(publicPrefix()) && !url.includes("..");
}

/** Deletes an image if (and only if) it lives in our bucket. Best effort. */
export async function removeImage(url: string | null | undefined): Promise<void> {
  if (!url || !isStoredImage(url)) return;
  const { SUPABASE_STORAGE_BUCKET: bucket } = supabaseAdminEnv();
  const path = decodeURIComponent(url.slice(publicPrefix().length));
  const { error } = await createSupabaseAdminClient().storage.from(bucket).remove([path]);
  if (error) console.warn("[storage] failed to remove", path, error.message);
}
