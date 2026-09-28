"use client";

import { windowApps } from "@/components/apps/registry";
import { useWindowManager } from "@/context/WindowManagerContext";
import { windows } from "@/lib/content";
import { Window } from "./Window";

/** Renders every open window with its app inside, in content order. */
export function WindowLayer() {
  const { state } = useWindowManager();

  return windows.windows
    .filter((config) => state.open[config.id])
    .map((config) => {
      const App = windowApps[config.id];
      return (
        <Window key={config.id} config={config}>
          <App />
        </Window>
      );
    });
}
