"use client";

import { useState, useTransition } from "react";
import { useCms } from "@/context/CmsContext";
import { monitor } from "@/lib/content";
import { interpolate } from "@/lib/format";

const a = monitor.account;
const control =
  "w-full rounded-lg border border-white/80 bg-white/75 px-3 py-2 text-[14px] text-ink outline-none focus:border-azure";

export function AccountPanel() {
  const { rootEmail, changePassword } = useCms();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (form: FormData) => {
    const current = String(form.get("current") ?? "");
    const next = String(form.get("next") ?? "");
    if (next !== String(form.get("confirm") ?? "")) return setMessage({ ok: false, text: a.mismatch });
    startTransition(async () => {
      const res = await changePassword(current, next);
      setMessage(res.ok ? { ok: true, text: a.success } : { ok: false, text: res.error });
    });
  };

  return (
    <form action={submit} className="flex max-w-sm flex-col gap-3">
      <h3 className="text-[18px] font-bold">{a.title}</h3>
      {rootEmail && <p className="mono text-[11px] text-ink-muted">{interpolate(a.signedInAs, { email: rootEmail })}</p>}
      {/* Hidden username helps password managers pair the new password with the account. */}
      <input type="email" name="username" autoComplete="username" value={rootEmail ?? ""} readOnly hidden />
      {(
        [
          ["current", a.current, "current-password"],
          ["next", a.next, "new-password"],
          ["confirm", a.confirm, "new-password"],
        ] as const
      ).map(([name, label, autoComplete]) => (
        <label key={name} className="flex flex-col gap-1">
          <span className="mono text-[11px] text-ink-muted uppercase">{label}</span>
          <input name={name} type="password" required autoComplete={autoComplete} maxLength={72} className={control} />
        </label>
      ))}
      <p className="text-[11px] text-ink-muted">{a.hint}</p>
      {message && (
        <p role="status" className={message.ok ? "text-[12px] font-semibold" : "text-[12px] font-semibold text-alert"}>
          {message.text}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer self-start rounded-[10px] bg-azure px-4 py-2 text-[14px] font-semibold text-white shadow-tile disabled:opacity-60"
      >
        {pending ? a.saving : a.submit}
      </button>
    </form>
  );
}
