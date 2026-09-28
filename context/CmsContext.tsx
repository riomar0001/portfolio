"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRootSession } from "@/hooks/useRootSession";
import { setTrackingPaused } from "@/lib/analytics/client";
import type { EntityKey } from "@/lib/cms/collections";
import { windows } from "@/lib/content";
import type { ChatSessionRow } from "@/types/activity";
import type { WindowId } from "@/types/content";
import { useWindowManager } from "./WindowManagerContext";

/** What the editor is working on, and the window it opens inside. `item` is absent when creating. */
export interface EditorTarget {
  entity: EntityKey;
  windowId: WindowId;
  item?: { id?: string } & object;
}

type CmsValue = ReturnType<typeof useRootSession> & {
  editing: EditorTarget | null;
  openEditor: (target: EditorTarget) => void;
  closeEditor: () => void;
  /** The chat session shown in the transcript window. */
  chatSession: ChatSessionRow | null;
  openChatSession: (session: ChatSessionRow, source?: Element | null) => void;
};

const CmsContext = createContext<CmsValue | null>(null);

const rootOnlyWindows = windows.windows.filter((w) => w.rootOnly).map((w) => w.id);

export function CmsProvider({ children }: { children: ReactNode }) {
  const session = useRootSession();
  const [editing, setEditing] = useState<EditorTarget | null>(null);
  const [chatSession, setChatSession] = useState<ChatSessionRow | null>(null);
  const closeEditor = useCallback(() => setEditing(null), []);
  const { openWindow, closeWindow } = useWindowManager();

  // Admin browsing is not counted as visitor activity.
  useEffect(() => setTrackingPaused(session.isRoot), [session.isRoot]);

  const openChatSession = useCallback(
    (row: ChatSessionRow, source?: Element | null) => {
      setChatSession(row);
      openWindow("chatlog", source);
    },
    [openWindow],
  );

  // Leaving root mode closes the editor and every root-only window.
  const signOut = session.signOut;
  const value = useMemo<CmsValue>(
    () => ({
      ...session,
      signOut: async () => {
        setEditing(null);
        setChatSession(null);
        rootOnlyWindows.forEach((id) => closeWindow(id));
        await signOut();
      },
      editing: session.isRoot ? editing : null,
      openEditor: setEditing,
      closeEditor,
      chatSession: session.isRoot ? chatSession : null,
      openChatSession,
    }),
    [session, signOut, editing, closeEditor, chatSession, openChatSession, closeWindow],
  );

  return <CmsContext value={value}>{children}</CmsContext>;
}

export function useCms(): CmsValue {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error("useCms must be used inside <CmsProvider>");
  return ctx;
}
