"use client";

import { type RefObject, useLayoutEffect } from "react";

/**
 * Scrolls `ref` to the bottom whenever `trigger` changes. With `upTo`, every
 * scrollable ancestor up to (not including) the matching element is scrolled
 * too — the terminal sits inside a scrollable window body.
 */
export function useStickToBottom(
  ref: RefObject<HTMLElement | null>,
  trigger: unknown,
  { upTo }: { upTo?: string } = {},
) {
  useLayoutEffect(() => {
    const scroll = () => {
      let node: HTMLElement | null = ref.current;
      while (node && !(upTo && node.matches(upTo))) {
        if (node.scrollHeight > node.clientHeight) node.scrollTop = node.scrollHeight;
        if (!upTo) break;
        node = node.parentElement;
      }
    };
    scroll();
    // Re-run after layout settles (fonts, window open animation).
    const t1 = setTimeout(scroll, 0);
    const t2 = setTimeout(scroll, 80);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [ref, trigger, upTo]);
}
