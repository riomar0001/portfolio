"use client";

import { useCallback, useMemo, useState } from "react";
import { changePassword, getRootStatus, type SignInResult, signIn, signOut } from "@/server/actions/auth";

/**
 * "root" = a Supabase session whose email is on the server's admin allowlist.
 * Sign-in runs through a Server Action (logged + throttled). The flag here only
 * toggles the admin UI; every write is re-authorized on the server.
 */
export function useRootSession() {
  const [rootEmail, setRootEmail] = useState<string | null>(null);

  /** Resume an existing admin session without asking for credentials. */
  const resume = useCallback(async () => {
    const status = await getRootStatus();
    if (status.admin && status.email) setRootEmail(status.email);
    return status.admin ? status.email : null;
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<SignInResult> => {
    const result = await signIn(email, password);
    if (result.ok) setRootEmail(result.email);
    return result;
  }, []);

  const logout = useCallback(async () => {
    setRootEmail(null);
    await signOut();
  }, []);

  return useMemo(
    () => ({ isRoot: rootEmail !== null, rootEmail, resume, signIn: login, signOut: logout, changePassword }),
    [rootEmail, resume, login, logout],
  );
}
