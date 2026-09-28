import type { Ref } from "react";
import { site } from "@/lib/content";
import { cn } from "@/lib/cn";
import type { WindowVariant } from "@/types/content";

const barStyles: Record<WindowVariant, { bar: string; file: string }> = {
  glass: { bar: "border-white/70 bg-white/30 text-ink", file: "text-ink-muted" },
  note: { bar: "border-white/70 bg-[rgba(160,220,255,.5)] text-ink", file: "text-ink-muted" },
  dark: { bar: "border-white/14 bg-white/6 text-white", file: "text-[#b9cedd]" },
};

interface TitleBarProps {
  ref?: Ref<HTMLDivElement>;
  title: string;
  file: string;
  variant: WindowVariant;
  onClose: () => void;
  onMinimize: () => void;
}

/** Window title bar; also the drag handle. */
export function TitleBar({ ref, title, file, variant, onClose, onMinimize }: TitleBarProps) {
  const s = barStyles[variant];
  const { close, minimize } = site.windowControls;

  return (
    <div
      ref={ref}
      className={cn("flex flex-none cursor-grab items-center gap-2 border-b px-3 py-[9px] select-none", s.bar)}
    >
      <button
        type="button"
        title={close}
        aria-label={close}
        onClick={onClose}
        className="size-[13px] cursor-pointer rounded-full border border-white/70 bg-alert"
      />
      <button
        type="button"
        title={minimize}
        aria-label={minimize}
        onClick={onMinimize}
        className="size-[13px] cursor-pointer rounded-full border border-white/70 bg-amber"
      />
      <span className="mono flex-1 text-center text-[12px] font-medium">{title}</span>
      <span className={cn("mono text-[12px]", s.file)}>{file}</span>
    </div>
  );
}
