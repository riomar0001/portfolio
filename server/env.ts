import "server-only";
import { z } from "zod";

/**
 * Server environment, validated per concern so a missing AI key doesn't take
 * down the CMS (and vice versa). Each getter throws a readable error naming
 * the missing variables.
 */
function read<T extends z.ZodRawShape>(name: string, shape: T): z.infer<z.ZodObject<T>> {
  const parsed = z.object(shape).safeParse(process.env);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`${name} is not configured — missing/invalid env: ${keys}`);
  }
  return parsed.data;
}

export const dbEnv = () => read("Database", { DATABASE_URL: z.string().min(1) });

export const supabaseEnv = () =>
  read("Supabase", {
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  });

export const supabaseAdminEnv = () =>
  read("Supabase admin", {
    NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
    SUPABASE_STORAGE_BUCKET: z.string().min(1).default("portfolio-assets"),
  });

/** Comma-separated allowlist of emails that may enter root mode. */
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const aiEnv = () =>
  read("Workers AI", {
    CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
    CLOUDFLARE_AUTH_TOKEN: z.string().min(1),
    CLOUDFLARE_AI_MODEL: z.string().min(1).default("@cf/qwen/qwen3.8-27b"),
    CLOUDFLARE_GUARD_MODEL: z.string().min(1).default("@cf/meta/llama-guard-3-8b"),
    /** HMAC key for signing assistant replies and hashing client ids. */
    CHAT_SIGNING_SECRET: z.string().min(32, "use at least 32 random characters"),
  });
