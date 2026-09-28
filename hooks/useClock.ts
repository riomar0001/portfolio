"use client";

import { useEffect, useMemo, useState } from "react";
import { createClockFormatters } from "@/lib/time";

/** Formatted wall-clock strings for a time zone, refreshed on an interval. */
export function useClock(timeZone: string, intervalMs = 10_000) {
  const [now, setNow] = useState(() => new Date());
  const format = useMemo(() => createClockFormatters(timeZone), [timeZone]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return { menu: format.menu(now), big: format.big(now) };
}
