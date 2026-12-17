"use client";

import type { CSSProperties, ReactNode } from "react";
import { EditorPanel } from "@/components/cms/EditorPanel";
import { useCms } from "@/context/CmsContext";
import { CurrentWindowContext } from "@/context/CurrentWindowContext";
import { useWindowManager } from "@/context/WindowManagerContext";
import { useWindowFrame } from "@/hooks/useWindowFrame";
import { useWindowResize } from "@/hooks/useWindowResize";
import { LiquidGlass } from "@/components/ui/LiquidGlass";
import { cn } from "@/lib/cn";
import type { WindowConfig, WindowVariant } from "@/types/content";
import { ResizeHandles } from "./ResizeHandles";
import { TitleBar } from "./TitleBar";

const frameStyles: Record<WindowVariant, string> = {
  glass: "bg-glass/(--glass-tint) text-ink",
  note: "bg-note text-ink",
  dark: "bg-[rgba(7,18,30,.93)] text-cream", // the terminal stays dark in both themes
};

/** Draggable, resizable glass window. Width and height caps come from CSS vars so drag-resizing can override them inline. */
export function Window({ config, children }: { config: WindowConfig; children: ReactNode }) {
  const { state, isMobile, focusWindow } = useWindowManager();
  const { frameRef, handleRef, requestClose } = useWindowFrame(config);
  const startResize = useWindowResize(config.id, frameRef);
  const { editing, closeEditor } = useCms();
  const editor = editing?.windowId === config.id ? editing : null;

  const close = (toDock: boolean) => {
    if (editor) closeEditor();
    requestClose(toDock);
  };
  const [left, top] = config.position[isMobile ? "mobile" : "desktop"];

  const style = {
    left,
    top,
    zIndex: 10 + (state.z[config.id] ?? 1),
    "--win-w": `min(${config.width}px, calc(100vw - 24px))`,
    "--win-max-h": isMobile ? "calc(100vh - 84px)" : "calc(100vh - 150px)",
  } as CSSProperties;

  return (
    <section
      ref={frameRef}
      data-win={config.id}
      aria-label={config.title}
      onMouseDown={() => focusWindow(config.id)}
      style={style}
      className={cn(
        "absolute flex max-h-(--win-max-h) w-(--win-w) flex-col overflow-hidden rounded-[18px] border border-edge/70 shadow-window backdrop-blur-[24px] backdrop-saturate-160",
        frameStyles[config.variant],
        config.variant !== "dark" && "glass-rim",
      )}
    >
      <TitleBar
        ref={handleRef}
        title={config.title}
        file={config.file}
        variant={config.variant}
        onClose={() => close(false)}
        onMinimize={() => close(true)}
      />
      <CurrentWindowContext value={config.id}>
        <div className="min-h-0 flex-auto overflow-auto">
          {editor && <EditorPanel key={`${editor.entity}:${editor.item?.id ?? "new"}`} target={editor} />}
          {/* The app stays mounted (keeping its selection) while the editor is open. */}
          <div className={editor ? "hidden" : "contents"}>{children}</div>
        </div>
      </CurrentWindowContext>
      {config.resizable && <ResizeHandles onResizeStart={startResize} />}
      {config.variant !== "dark" &&<LiquidGlass targetRef={frameRef} radius={18} blur={10} />}
    </section>
  );
}
