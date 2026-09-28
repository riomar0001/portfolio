import "server-only";
import { adminEmails } from "./env";
import { createSupabaseServerClient } from "./supabase";

export class UnauthorizedError extends Error {
  constructor() {
    super("Not authorized");
  }
}

/**
 * The signed-in admin, or null. `getUser()` validates the JWT with Supabase
 * Auth (unlike `getSession()`, which trusts the cookie), and the email must be
 * on the ADMIN_EMAILS allowlist — any other Supabase user is rejected.
 */
export async function getAdmin(): Promise<{ id: string; email: string } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (error || !data.user || !email) return null;
  if (!adminEmails().includes(email)) return null;
  return { id: data.user.id, email };
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) throw new UnauthorizedError();
  return admin;
}
