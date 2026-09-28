"use server";

import { z } from "zod";
import type { AuthRow, ChatSessionRow, Overview, Page, VisitRow } from "@/types/activity";
import { getOverview, listAuthEvents, listChatSessions, listVisits } from "../analytics";
import { requireAdmin } from "../auth";
import { getPortfolio } from "../portfolio";

// Admin-only reads for the System Monitor. Each call re-checks the session.

const pageArg = z.number().int().min(1).max(100_000);

export async function fetchOverview(): Promise<Overview> {
  await requireAdmin();
  const { profile } = await getPortfolio();
  return getOverview(profile.timeZone);
}

export async function fetchVisits(page = 1): Promise<Page<VisitRow>> {
  await requireAdmin();
  return listVisits(pageArg.parse(page));
}

export async function fetchChatSessions(page = 1): Promise<Page<ChatSessionRow>> {
  await requireAdmin();
  return listChatSessions(pageArg.parse(page));
}

export async function fetchLogins(page = 1): Promise<Page<AuthRow>> {
  await requireAdmin();
  return listAuthEvents(pageArg.parse(page));
}
