"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { recordAuthEvent } from "../activity";
import { getAdmin } from "../auth";
import { adminEmails } from "../env";
import { consume, hashId } from "../rate-limit";
import { getClientInfo } from "../request-info";
import { createSupabaseServerClient } from "../supabase";

export type SignInResult = { ok: true; email: string } | { ok: false; reason: "failed" | "notAdmin" | "locked" };
export type PasswordResult = { ok: true } | { ok: false; error: string };

const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

/** Strength rules on top of whatever Supabase enforces. */
const newPassword = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(72, "Use at most 72 characters.")
  .refine((p) => /[a-z]/i.test(p) && /[^a-z]/i.test(p), "Mix letters with numbers or symbols.");

const client = async () => getClientInfo(await headers());

/** Whether the current Supabase session belongs to an allowlisted admin. */
export async function getRootStatus(): Promise<{ admin: boolean; email: string | null }> {
  try {
    const admin = await getAdmin();
    return { admin: !!admin, email: admin?.email ?? null };
  } catch {
    return { admin: false, email: null };
  }
}

/**
 * Admin sign-in (terminal `sudo su`). Runs on the server so every attempt is
 * logged and brute force is throttled per IP and per account.
 */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  const info = await client();
  const parsed = credentials.safeParse({ email, password });
  if (!parsed.success) {
    await recordAuthEvent(info, "login_failed", String(email).slice(0, 200), "invalid input");
    return { ok: false, reason: "failed" };
  }
  const creds = parsed.data;

  const allowed = await consume([
    { key: `login:ip:${hashId(info.ip)}`, max: 5, windowSeconds: 15 * 60 },
    { key: `login:acct:${hashId(creds.email)}`, max: 10, windowSeconds: 60 * 60 },
  ]);
  // Past the limit, attempts are rejected without logging (a flood can't fill the history).
  if (!allowed) return { ok: false, reason: "locked" };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(creds);
  if (error || !data.user) {
    await recordAuthEvent(info, "login_failed", creds.email, error?.code ?? "invalid credentials");
    return { ok: false, reason: "failed" };
  }
  if (!adminEmails().includes(data.user.email?.toLowerCase() ?? "")) {
    await supabase.auth.signOut();
    await recordAuthEvent(info, "login_failed", creds.email, "not an admin");
    return { ok: false, reason: "notAdmin" };
  }

  await recordAuthEvent(info, "login", creds.email);
  return { ok: true, email: creds.email };
}

export async function signOut(): Promise<void> {
  const admin = await getAdmin();
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  if (admin) await recordAuthEvent(await client(), "logout", admin.email);
}

/** Re-verifies the current password, then sets a new one (terminal `passwd` / System Monitor). */
export async function changePassword(current: string, next: string): Promise<PasswordResult> {
  const info = await client();
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Not authorized. Run `sudo su` again." };

  const strength = newPassword.safeParse(next);
  if (!strength.success) return { ok: false, error: strength.error.issues[0].message };
  if (next === current) return { ok: false, error: "The new password must be different." };

  const allowed = await consume([{ key: `passwd:${hashId(admin.id)}`, max: 5, windowSeconds: 15 * 60 }]);
  if (!allowed) return { ok: false, error: "Too many attempts. Try again in a few minutes." };

  const supabase = await createSupabaseServerClient();
  const verify = await supabase.auth.signInWithPassword({ email: admin.email, password: String(current).slice(0, 200) });
  if (verify.error) {
    await recordAuthEvent(info, "password_change_failed", admin.email, "wrong current password");
    return { ok: false, error: "Current password is incorrect." };
  }

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    await recordAuthEvent(info, "password_change_failed", admin.email, error.code ?? error.message);
    return { ok: false, error: error.message };
  }
  await recordAuthEvent(info, "password_changed", admin.email);
  return { ok: true };
}
