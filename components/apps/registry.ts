import type { ComponentType } from "react";
import type { WindowId } from "@/types/content";
import { AboutApp } from "./AboutApp";
import { AwardsApp } from "./AwardsApp";
import { CertificatesApp } from "./CertificatesApp";
import { ChatApp } from "./chat/ChatApp";
import { ContactApp } from "./ContactApp";
import { ExperienceApp } from "./ExperienceApp";
import { ChatLogApp } from "./monitor/ChatLogApp";
import { MonitorApp } from "./monitor/MonitorApp";
import { ProjectsApp } from "./ProjectsApp";
import { SkillsApp } from "./SkillsApp";
import { TerminalApp } from "./TerminalApp";
import { WelcomeApp } from "./WelcomeApp";

/** Which component renders inside each window. */
export const windowApps: Record<WindowId, ComponentType> = {
  note: WelcomeApp,
  about: AboutApp,
  projects: ProjectsApp,
  skills: SkillsApp,
  experience: ExperienceApp,
  awards: AwardsApp,
  certs: CertificatesApp,
  contact: ContactApp,
  terminal: TerminalApp,
  chat: ChatApp,
  monitor: MonitorApp,
  chatlog: ChatLogApp,
};
