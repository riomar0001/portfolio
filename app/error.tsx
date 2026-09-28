"use client";

import { site } from "@/lib/content";

export default function BootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mono flex h-screen flex-col items-center justify-center gap-4 bg-ink p-6 text-center text-[13px] text-paper">
      <div className="text-[28px] font-extrabold tracking-[-.03em]">{site.brand.name}</div>
      <div className="text-[#ffb4a4]">[fail] could not mount /home/mario — content service unavailable</div>
      <button type="button" onClick={reset} className="cursor-pointer rounded-lg bg-sky px-3 py-2 text-ink">
        reboot
      </button>
    </div>
  );
}
