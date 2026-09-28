import type { PointerEventHandler } from "react";
import type { ResizeDirection } from "@/hooks/useWindowResize";

const handles: { dir: ResizeDirection; className: string }[] = [
  { dir: "x", className: "top-10 right-0 bottom-[22px] w-2 cursor-ew-resize" },
  { dir: "y", className: "right-[22px] bottom-0 left-0 h-2 cursor-ns-resize" },
  { dir: "xy", className: "right-0 bottom-0 size-[22px] cursor-nwse-resize" },
];

/** Invisible hit areas on the right edge, bottom edge and bottom-right corner. */
export function ResizeHandles({ onResizeStart }: { onResizeStart: (dir: ResizeDirection) => PointerEventHandler }) {
  return handles.map((h) => (
    <div
      key={h.dir}
      data-resize={h.dir}
      aria-hidden
      onPointerDown={onResizeStart(h.dir)}
      className={`absolute z-5 touch-none ${h.className}`}
    />
  ));
}
