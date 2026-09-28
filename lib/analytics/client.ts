/**
 * Browser side of visit tracking. The server derives IP, location and browser
 * from request headers — the client only says "a visit started" and "this mini
 * app was opened". Tracking pauses in root mode so admin work isn't counted.
 */
import type { WindowId } from "@/types/content";

let visitId: string | null = null;
let started = false;
let paused = false;
const pending: WindowId[] = [];

const send = (body: unknown) =>
  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => null);

/** Once per page load. Opens that happen before the id arrives are queued. */
export function startVisit() {
  if (started || typeof window === "undefined") return;
  started = true;
  send({ type: "visit", path: location.pathname, referrer: document.referrer || null })
    .then((res) => (res && res.ok && res.status === 200 ? res.json() : null))
    .then((data: { visitId?: string } | null) => {
      visitId = data?.visitId ?? null;
      if (visitId) pending.splice(0).forEach(trackAppOpen);
    })
    .catch(() => {});
}

export function trackAppOpen(app: WindowId) {
  if (paused) return;
  if (!visitId) {
    if (pending.length < 50) pending.push(app);
    return;
  }
  send({ type: "app", visitId, app });
}

export const getVisitId = () => visitId;

export function setTrackingPaused(value: boolean) {
  paused = value;
}
