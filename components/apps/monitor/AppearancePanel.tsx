"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useGlass } from "@/context/GlassContext";
import { monitor } from "@/lib/content";
import { DEFAULT_GLASS, type GlassRangeKey, glassRanges, sameGlass } from "@/lib/glass";
import { saveGlass } from "@/server/actions/cms";

const a = monitor.appearance;
const sliders = Object.keys(glassRanges) as GlassRangeKey[];
/** Tint and the frosted fallback still apply when refraction is off. */
const refractionOnly = new Set<GlassRangeKey>(["refraction", "bezel", "blur", "saturation", "highlight"]);
const button =
  "cursor-pointer rounded-[10px] border border-ink/15 bg-glass/80 px-3.5 py-2 text-[13px] font-semibold hover:bg-glass disabled:cursor-default disabled:opacity-50";

export function AppearancePanel() {
  const { settings, saved, preview } = useGlass();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = !sameGlass(settings, saved);

  // An unsaved preview must not outlive the panel that made it.
  useEffect(() => () => preview(null), [preview]);

  const change = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    setMessage(null);
    preview({ ...settings, [key]: value });
  };

  const save = () =>
    startTransition(async () => {
      const res = await saveGlass(settings);
      if (!res.ok) return setMessage({ ok: false, text: res.error });
      preview(null);
      setMessage({ ok: true, text: a.saved });
    });

  return (
    <form action={save} className="flex max-w-md flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h3 className="text-[18px] font-bold">{a.title}</h3>
        <p className="text-[12px] text-ink-muted">{a.intro}</p>
      </header>

      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={settings.enabled}
          onChange={(e) => change("enabled", e.target.checked)}
          className="mt-0.5 size-4 cursor-pointer accent-azure"
        />
        <span className="flex flex-col gap-0.5">
          <span className="text-[14px] font-semibold">{a.enabled}</span>
          <span className="text-[11px] text-ink-muted">{a.enabledHint}</span>
        </span>
      </label>

      {sliders.map((key) => (
        <Slider
          key={key}
          name={key}
          value={settings[key]}
          disabled={!settings.enabled && refractionOnly.has(key)}
          onChange={(v) => change(key, v)}
        />
      ))}

      {(message || dirty) && (
        <p role="status" className={message && !message.ok ? "text-[12px] font-semibold text-danger" : "text-[12px] font-semibold"}>
          {message?.text ?? a.unsaved}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={!dirty || pending}
          className="cursor-pointer rounded-[10px] bg-azure px-4 py-2 text-[14px] font-semibold text-white shadow-tile disabled:cursor-default disabled:opacity-60"
        >
          {pending ? a.saving : a.save}
        </button>
        <button type="button" disabled={!dirty || pending} onClick={() => preview(null)} className={button}>
          {a.discard}
        </button>
        <button
          type="button"
          disabled={sameGlass(settings, DEFAULT_GLASS) || pending}
          onClick={() => {
            setMessage(null);
            preview(DEFAULT_GLASS);
          }}
          className={button}
        >
          {a.defaults}
        </button>
      </div>
    </form>
  );
}

function Slider({ name, value, disabled, onChange }: { name: GlassRangeKey; value: number; disabled: boolean; onChange: (v: number) => void }) {
  const id = useId();
  const { min, max, step } = glassRanges[name];
  const { label, hint } = a.fields[name];

  return (
    <div className={disabled ? "flex flex-col gap-1 opacity-50" : "flex flex-col gap-1"}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="mono text-[12px] text-ink-muted tabular-nums">
          {value}%
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-describedby={`${id}-hint`}
        aria-valuetext={`${value}%`}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (Number.isInteger(v) && v >= min && v <= max) onChange(v);
        }}
        className="h-6 w-full cursor-pointer accent-azure disabled:cursor-default"
      />
      <p id={`${id}-hint`} className="text-[11px] text-ink-muted">
        {hint}
      </p>
    </div>
  );
}
