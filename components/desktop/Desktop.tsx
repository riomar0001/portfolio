"use client";

import { WindowLayer } from "@/components/window/WindowLayer";
import { useWindowManager } from "@/context/WindowManagerContext";
import { DesktopHome } from "./DesktopHome";
import { MobileHome } from "./MobileHome";
import { Wallpaper } from "./Wallpaper";

/** The area under the menubar: wallpaper, icons/widgets and the window layer. Also the drag bounds. */
export function Desktop() {
  const { isMobile, desktopRef } = useWindowManager();

  return (
    <main ref={desktopRef} data-desktop="" className="bg-desktop absolute inset-x-0 top-[34px] bottom-0 overflow-hidden">
      <Wallpaper />
      {isMobile ? <MobileHome /> : <DesktopHome />}
      <WindowLayer />
    </main>
  );
}
