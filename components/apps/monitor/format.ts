import { monitor } from "@/lib/content";
import type { ClientColumns } from "@/types/activity";

export const location = (r: ClientColumns) =>
  [r.city, r.region, r.country].filter(Boolean).join(", ") || monitor.unknownLocation;

export const client = (r: ClientColumns) => [r.browser, r.os, r.device].filter(Boolean).join(" · ");

export function formatTime(iso: string, timeZone: string) {
  return new Date(iso).toLocaleString("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
