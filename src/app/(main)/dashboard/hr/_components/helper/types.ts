import type { Permissions } from "@/lib/hr/permissions";
import type { HrData } from "@/lib/hr/types";

import type { Part } from "./find-part";

export interface HelpStep {
  /** What to light up: the first of these on the page. The step is left out when none is there. */
  on: Part | Part[];
  text: string;
}

export interface PageHelp {
  title: string;
  /** What it is for, in a sentence or two. */
  what: string;
  /** What is true at this moment, worked out from the records this person may see. */
  now?: string | null;
  steps: HelpStep[];
  /** Asked in the chat for them. Leave out to open the chat empty, or null when the page has its own chat. */
  question?: string | null;
  /** The one useful thing to do next, on another page. */
  action?: { label: string; href: string } | null;
}

export interface Situation {
  data: HrData;
  can: Permissions;
  industry: string | null;
  ownEmployeeId: string | null;
  today: string;
}

export type HelpWriter = (situation: Situation) => PageHelp | null;
