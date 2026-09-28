/**
 * Static UI copy and desktop configuration from `/content`.
 * Portfolio data (profile, projects, …) comes from the database instead —
 * read it on the client with `usePortfolio()`.
 */
import appsJson from "@/content/apps.json";
import awardsJson from "@/content/awards.json";
import certificationsJson from "@/content/certifications.json";
import chatJson from "@/content/chat.json";
import cmsJson from "@/content/cms.json";
import contactJson from "@/content/contact.json";
import monitorJson from "@/content/monitor.json";
import projectsJson from "@/content/projects.json";
import siteJson from "@/content/site.json";
import terminalJson from "@/content/terminal.json";
import welcomeJson from "@/content/welcome.json";
import windowsJson from "@/content/windows.json";
import type {
  AwardsCopy,
  CertificationsCopy,
  ChatContent,
  CmsCopy,
  ContactCopy,
  DesktopApp,
  MonitorCopy,
  ProjectsCopy,
  SiteContent,
  TerminalContent,
  WelcomeContent,
  WindowConfig,
  WindowId,
  WindowsContent,
} from "@/types/content";

export const site = siteJson as SiteContent;
export const apps = appsJson as DesktopApp[];
export const windows = windowsJson as WindowsContent;
export const welcome = welcomeJson as WelcomeContent;
export const projectsCopy = projectsJson as ProjectsCopy;
export const awardsCopy = awardsJson as AwardsCopy;
export const certificationsCopy = certificationsJson as CertificationsCopy;
export const contactCopy = contactJson as ContactCopy;
export const terminal = terminalJson as TerminalContent;
export const chat = chatJson as ChatContent;
export const cms = cmsJson as CmsCopy;
export const monitor = monitorJson as MonitorCopy;

const windowsById = new Map(windows.windows.map((w) => [w.id, w]));

export function getWindowConfig(id: WindowId): WindowConfig {
  const config = windowsById.get(id);
  if (!config) throw new Error(`Unknown window "${id}" — add it to content/windows.json`);
  return config;
}

/** Launcher apps for the current mode — root-only apps are hidden from visitors. */
export function visibleApps(isRoot: boolean): DesktopApp[] {
  return apps.filter((a) => isRoot || !a.rootOnly);
}

export function findApp(query: string, isRoot = false): DesktopApp | undefined {
  const q = query.toLowerCase();
  return visibleApps(isRoot).find((a) => a.id === q || a.label.toLowerCase() === q);
}
