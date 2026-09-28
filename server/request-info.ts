import "server-only";
import { userAgent } from "next/server";
import type { DeviceType } from "@/generated/prisma/client";

export interface ClientInfo {
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  browser: string | null;
  os: string | null;
  device: DeviceType;
  userAgent: string | null;
  isBot: boolean;
}

const header = (h: Headers, ...names: string[]) => {
  for (const n of names) {
    const v = h.get(n);
    if (v) {
      try {
        return decodeURIComponent(v).slice(0, 120);
      } catch {
        return v.slice(0, 120);
      }
    }
  }
  return null;
};

/** First hop of x-forwarded-for (set by the hosting proxy), else x-real-ip. */
export function clientIp(h: Headers): string {
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 64);
}

/**
 * Who is calling, from request headers only. Location comes from the hosting
 * edge's geo headers (Vercel `x-vercel-ip-*`, Cloudflare `cf-*`); it is null
 * when running locally or on a host that doesn't provide them. IPs are never
 * sent to a third-party lookup service.
 */
export function getClientInfo(h: Headers): ClientInfo {
  const ua = userAgent({ headers: h });
  const type = ua.device.type;
  const device: DeviceType = !type ? "desktop" : type === "mobile" || type === "tablet" ? type : "other";
  const join = (name?: string, version?: string) => (name ? `${name}${version ? ` ${version.split(".")[0]}` : ""}` : null);

  return {
    ip: clientIp(h),
    country: header(h, "x-vercel-ip-country", "cf-ipcountry"),
    region: header(h, "x-vercel-ip-country-region", "cf-region"),
    city: header(h, "x-vercel-ip-city", "cf-ipcity"),
    browser: join(ua.browser.name, ua.browser.version),
    os: join(ua.os.name, ua.os.version),
    device,
    userAgent: h.get("user-agent")?.slice(0, 400) ?? null,
    isBot: ua.isBot,
  };
}

/** Columns shared by every log table. */
export function logColumns(info: ClientInfo) {
  const { ip, country, region, city, browser, os, device } = info;
  return { ip, country, region, city, browser, os, device };
}

/** Browsers always send Origin on cross-site POSTs; only accept our own. */
export function isSameOrigin(h: Headers): boolean {
  const origin = h.get("origin");
  if (!origin) return h.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === (h.get("x-forwarded-host") ?? h.get("host"));
  } catch {
    return false;
  }
}
