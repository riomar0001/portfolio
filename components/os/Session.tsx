"use client";

import { type RefObject, useEffect } from "react";
import { Desktop } from "@/components/desktop/Desktop";
import { Dock } from "@/components/dock/Dock";
import { ChatProvider } from "@/context/ChatContext";
import { CmsProvider } from "@/context/CmsContext";
import { GlassProvider } from "@/context/GlassContext";
import { PortfolioProvider } from "@/context/PortfolioContext";
import { TerminalProvider } from "@/context/TerminalContext";
import { WindowManagerProvider } from "@/context/WindowManagerContext";
import { useBootIntro } from "@/hooks/useBootIntro";
import { useIsMobile } from "@/hooks/useIsMobile";
import { startVisit } from "@/lib/analytics/client";
import type { PortfolioContent } from "@/types/portfolio";
import { MenuBar } from "./MenuBar";

interface SessionProps {
  rootRef: RefObject<HTMLDivElement | null>;
  content: PortfolioContent;
}

/** Everything behind the boot screen: providers, menubar, desktop and dock. */
export function Session({ rootRef, content }: SessionProps) {
  const isMobile = useIsMobile();

  useEffect(() => startVisit(), []);

  // Runs after every child has mounted, so the whole desktop is in the timeline.
  useBootIntro(rootRef);

  return (
    <PortfolioProvider content={content}>
      <GlassProvider>
        <WindowManagerProvider isMobile={isMobile}>
          <CmsProvider>
            <ChatProvider>
              <TerminalProvider>
                <MenuBar />
                <Desktop />
                {!isMobile && <Dock />}
              </TerminalProvider>
            </ChatProvider>
          </CmsProvider>
        </WindowManagerProvider>
      </GlassProvider>
    </PortfolioProvider>
  );
}
