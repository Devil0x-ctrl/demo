import { fullName } from "@/lib/hr/metrics";
import type { HrData, WorkRecord } from "@/lib/hr/types";
import {
  checksFor,
  findIssues,
  findModule,
  isClosed,
  moduleAccess,
  recordsFor,
  type WorkModule,
  workUrl,
} from "@/lib/hr/work";

import type { HelpStep, PageHelp, Situation } from "./types";
import { WORK_WORDS } from "./work-words";

const attentionIn = (module: WorkModule) => `What needs attention in ${module.title}?`;

/** "Check-in" alone says little, so a record about someone carries their name. */
function nameRecord(record: WorkRecord, data: HrData): string {
  const person = data.employees.find((row) => row.id === record.employee_id);
  return `“${record.title.trim()}”${person ? ` for ${fullName(person)}` : ""}`;
}

function situationOf(
  module: WorkModule,
  { data, can, ownEmployeeId, today }: Situation,
): { text: string; worst: WorkRecord | null } {
  const rows = recordsFor(data, module);
  // Staff are only told about their own. Someone else has to sort out the rest.
  const isManager = moduleAccess(module, can).manage;
  const issues = findIssues(data, [module], today).filter(
    ({ record }) => isManager || (ownEmployeeId !== null && record.employee_id === ownEmployeeId),
  );
  const [worst] = issues;
  if (rows.length === 0) return { text: "Nothing here yet.", worst: null };
  if (worst) {
    const rest = new Set(issues.map(({ record }) => record.id)).size - 1;
    return {
      text: `${nameRecord(worst.record, data)}: ${worst.title}. ${worst.detail}${rest > 0 ? ` ${rest} more ${rest === 1 ? "needs" : "need"} a look too.` : ""}`,
      worst: worst.record,
    };
  }
  const open = rows.filter((record) => !isClosed(module, record)).length;
  const calm = module.checks && isManager ? " Nothing is late or missing." : "";
  const count = open === 0 ? "None are open." : `${open} ${open === 1 ? "is" : "are"} open.`;
  return { text: `${count}${calm}`, worst: null };
}

/** A list of one kind of record, such as Repairs or Grants. */
export function workPageHelp(moduleId: string, situation: Situation): PageHelp | null {
  const module = findModule(moduleId);
  const words = WORK_WORDS[moduleId];
  if (!module || !words) return null;
  const { can, ownEmployeeId, data } = situation;
  const access = moduleAccess(module, can);
  if (!access.view) return null;
  const canAdd = access.manage || (access.addOwn && ownEmployeeId !== null);
  const now = situationOf(module, situation);
  const first = now.worst;
  const [add, ...then] = module.steps;

  const steps: HelpStep[] = [
    {
      on: "summary",
      text:
        moduleId === "donations"
          ? "What you received, what is left after platform fees, and the Gift Aid you can still claim."
          : `How many are open${module.checks ? ", and how many are late or missing something" : ""}.${module.total ? ` The total is there too: ${module.total.label.toLowerCase()}.` : ""}`,
    },
    first
      ? {
          on: [{ record: first.id }, "row"],
          text: `${nameRecord(first, data)} needs you most. Press Open to see why and sort it out.`,
        }
      : {
          on: "row",
          text: `Each ${module.one} has its own line.${module.checks ? " If something needs doing, the Next column says what." : " Press Open to see everything about it."}`,
        },
  ];
  if (canAdd) steps.push({ on: [{ button: `New ${module.one}` }, "actions"], text: `Add one here. ${add}` });
  if (access.manage && then.length > 0) steps.push({ on: ["row", "summary"], text: `After that: ${then.join(" ")}` });

  return {
    title: words[0],
    what: words[1],
    now: now.text,
    steps,
    question: access.manage ? attentionIn(module) : undefined,
    action: first ? { label: "Open it", href: workUrl(module.id, first.id) } : null,
  };
}

/** One record, such as one repair. */
export function recordHelp(moduleId: string, id: string, situation: Situation): PageHelp | null {
  const module = findModule(moduleId);
  if (!module) return null;
  const { data, can, today } = situation;
  const access = moduleAccess(module, can);
  const record = recordsFor(data, module).find((row) => row.id === id);
  if (!access.view || !record) return null;
  const [problem] = checksFor(module, record, data, today)
    .filter(({ level }) => level === "urgent" || level === "soon")
    .sort((a, b) => Number(b.level === "urgent") - Number(a.level === "urgent"));
  let now: string | null = module.checks ? "Nothing needs doing here." : null;
  if (problem) now = `${problem.title}. ${problem.detail}`;

  return {
    title: `Everything about this ${module.one}`,
    what: "One page for the whole story: its stage, the details, what still needs doing and anything linked to it.",
    now,
    steps: [
      {
        on: { card: "Where is it up to?" },
        text: access.manage
          ? "The stages from start to finish. Press the next one when it moves on, and the whole app keeps up."
          : "The stages from start to finish, and where this one is now.",
      },
      {
        on: { card: "What needs doing" },
        text: "Worked out from the answers you gave. Links go to the official rule, so you can check it yourself.",
      },
      {
        on: { card: "Details" },
        text: access.manage
          ? "The facts. Press Edit at the top to change them. You are only asked questions that fit."
          : "The facts, all in one place.",
      },
    ],
    question: access.manage ? attentionIn(module) : undefined,
  };
}
