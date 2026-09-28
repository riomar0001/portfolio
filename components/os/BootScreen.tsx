import { site } from "@/lib/content";
import { cn } from "@/lib/cn";

/** Full-screen boot splash. Animated away by `useBootIntro`. */
export function BootScreen() {
  return (
    <div
      data-boot=""
      className="absolute inset-0 z-200 flex flex-col items-center justify-center gap-[26px] bg-navy p-6 text-cream"
    >
      <div data-bootlogo="" className="flex items-center gap-3">
        <span className="mono flex size-11 items-center justify-center rounded-xl bg-ice text-[16px] font-semibold text-navy">
          {site.brand.glyph}
        </span>
        <span className="text-[34px] font-extrabold tracking-[-.03em]">{site.brand.name}</span>
      </div>

      <div className="mono min-w-[min(360px,80vw)] text-[12px] leading-[1.9] text-[#bdb8ad]">
        {site.boot.lines.map((line) => (
          <div key={line.text} data-bootline="" className={cn(line.highlight && "text-ice")}>
            {line.text}
          </div>
        ))}
      </div>

      <div className="h-1.5 w-[min(360px,80vw)] overflow-hidden rounded-md bg-[#1d3a52]">
        {/* Inline transform (not Tailwind's `scale` property) so GSAP can animate it. */}
        <div data-bootbar="" className="size-full origin-left bg-ice" style={{ transform: "scaleX(0)" }} />
      </div>
    </div>
  );
}
