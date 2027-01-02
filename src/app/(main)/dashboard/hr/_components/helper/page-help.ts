import { getClearance } from "@/lib/hr/clearance";
import { daysBetween, todayKey } from "@/lib/hr/format";
import type { Permissions } from "@/lib/hr/permissions";
import type { HrData } from "@/lib/hr/types";

export interface HelpStep {
  /** The part of the page to light up. A step is left out when its part is not on the page. */
  target: string;
  text: string;
}

export interface PageHelp {
  title: string;
  /** What it is for, in a sentence or two. */
  what: string;
  /** What is true on this page at this moment, worked out from the records. */
  now: string;
  steps: HelpStep[];
  question: string;
  /** The one useful thing to do next. */
  action: { label: string; href: string } | null;
}

interface Situation {
  data: HrData;
  can: Permissions;
  industry: string | null;
}

const OUTSIDE_HELP: Record<string, string> = {
  construction: "groundworkers and scaffolders",
  lettings: "cleaners and handymen",
  charity: "freelance trainers and event crew",
  healthcare: "agency nurses and carers",
  education: "supply teachers and tutors",
};

function startsWhen(starts: string | null, today: string): string {
  if (!starts) return "has no start date";
  const days = daysBetween(today, starts);
  if (days < 0) return "has already started";
  if (days === 0) return "starts today";
  return days === 1 ? "starts tomorrow" : `starts in ${days} days`;
}

function clearedToWork({ data, can, industry }: Situation): PageHelp | null {
  if (!can.manageHr) return null;
  const today = todayKey();
  const rows = getClearance(data, today);
  const blocked = rows.filter((row) => row.state === "stop");
  const unclear = rows.filter((row) => row.state === "review");
  const first = blocked[0] ?? unclear[0];

  let now = `All ${rows.length} people are cleared. Nothing to do today.`;
  if (blocked.length > 0) {
    now = `${first.name} ${startsWhen(first.starts, today)}, but is not cleared. ${first.reasons[0]}.`;
    if (blocked.length > 1)
      now += ` ${blocked.length - 1} more ${blocked.length === 2 ? "is" : "are"} in the same position.`;
  } else if (first) {
    now = `Nobody is stopped from working, but ${first.name}'s record has something missing.`;
  }
  const others = OUTSIDE_HELP[industry ?? ""] ?? "freelancers and agency workers";

  return {
    title: "Who is allowed to start work?",
    what: `UK law expects a right-to-work check before people start. This page keeps track of it for your staff, and for outside help such as ${others}.`,
    now,
    steps: [
      {
        target: 'section[aria-label="Summary"]',
        text: "The quick summary. People under Not cleared should not start yet. Cleared means the check is done.",
      },
      {
        target: '[data-help="row"]',
        text: first
          ? `The person who needs you most is always at the top. Here it is ${first.name}. Press Sort out to record the check.`
          : "Each person has a line here. Anyone who needs you moves to the top.",
      },
      {
        target: '[data-help="proof"]',
        text: "If the Home Office ever asks, this puts everyone's checks into one Excel file.",
      },
    ],
    question: "Which subcontractors are not cleared?",
    action: first ? { label: `Sort out ${first.name.split(" ")[0]}`, href: first.href } : null,
  };
}

/** One entry for each page that has a helper. Only one page has it while it is being tried out. */
const PAGES: Record<string, (situation: Situation) => PageHelp | null> = {
  "cleared-to-work": clearedToWork,
};

export const hasPageHelp = (pathname: string) => Object.hasOwn(PAGES, pathname.replace("/dashboard/hr/", ""));

export const getPageHelp = (pathname: string, situation: Situation): PageHelp | null =>
  hasPageHelp(pathname) ? PAGES[pathname.replace("/dashboard/hr/", "")](situation) : null;
