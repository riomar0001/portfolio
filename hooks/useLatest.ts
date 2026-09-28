"use client";

import { useLayoutEffect, useRef } from "react";

/** A ref that always holds the latest value, for long-lived callbacks (GSAP, Draggable). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
