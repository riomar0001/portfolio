export interface WindowSize {
  w: number;
  h: number;
  max?: boolean;
  /** Size to restore when leaving the maximized state. */
  prev?: WindowSize | null;
}

/** Position and size a window keeps across close / reopen. */
export interface WindowGeometry {
  pos?: { x: number; y: number };
  size?: WindowSize | null;
}

export const MIN_WINDOW_WIDTH = 280;
export const MIN_WINDOW_HEIGHT = 180;

/**
 * Writes a user-chosen size onto the window frame, or clears it so the
 * frame falls back to its CSS defaults. Elements marked `data-fill` stretch
 * to the new height (terminal, chat).
 */
export function applyFrameSize(el: HTMLElement, size: WindowSize | null | undefined) {
  const fills = el.querySelectorAll<HTMLElement>("[data-fill]");
  if (!size) {
    el.style.width = "";
    el.style.height = "";
    el.style.maxHeight = "";
    fills.forEach((f) => (f.style.height = ""));
    return;
  }
  el.style.width = `${size.w}px`;
  el.style.height = `${size.h}px`;
  el.style.maxHeight = "none";
  fills.forEach((f) => (f.style.height = "100%"));
}
