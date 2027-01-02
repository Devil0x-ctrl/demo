import { daysBetween, formatDate, todayKey } from "./format";
import { fullName, isCurrentEmployee, latestRightToWork } from "./metrics";
import type { HrData, WorkValues } from "./types";

/**
 * Right-to-work checks cover individual subcontractors, as well as employees, for work that starts from this date.
 * Home Office code of practice on preventing illegal working, in force from 1 October 2026.
 */
export const SUBCONTRACTOR_RULE_FROM = "2026-10-01";
export const RIGHT_TO_WORK_GUIDE = "https://www.gov.uk/government/publications/right-to-work-checks-employers-guide";
const WARN_DAYS = 60;

export const CHECK_ROUTES: Record<string, string> = {
  online: "Home Office online check, with a share code",
  documents: "Original documents, seen in person",
  provider: "Registered digital checking company",
  employer_service: "Home Office Employer Checking Service",
  agency: "Agency confirmed it in writing",
};

export type ClearanceState = "stop" | "review" | "ending" | "cleared";

interface Result {
  state: ClearanceState;
  /** The most important thing first. Empty when there is nothing to do. */
  reasons: string[];
}

export interface ClearanceRow extends Result {
  id: string;
  name: string;
  type: "Employee" | "Subcontractor" | "Own company" | "Agency worker";
  role: string;
  starts: string | null;
  checkedOn: string | null;
  route: string | null;
  ends: string | null;
  href: string;
}

const text = (value: WorkValues[string] | undefined) => String(value ?? "");

function endState(ends: string, today: string): Result | null {
  if (!ends) return null;
  const days = daysBetween(today, ends);
  if (days < 0) return { state: "stop", reasons: [`Permission to work ended on ${formatDate(ends)}`] };
  return days <= WARN_DAYS ? { state: "ending", reasons: [`Permission ends on ${formatDate(ends)}`] } : null;
}

/** What the record proves about one subcontractor, contractor or agency worker. */
export function contractorClearance(values: WorkValues, today: string): Result {
  const starts = text(values.start_date);
  const checkedOn = text(values.checked_on);
  const isAgency = text(values.kind) === "agency";

  if (text(values.work_check) !== "yes") {
    if (isAgency) return { state: "stop", reasons: ["No written confirmation from the agency that they checked"] };
    if (starts && starts < SUBCONTRACTOR_RULE_FROM) {
      return { state: "review", reasons: ["Started before the rule changed. Find out if you need a check"] };
    }
    if (text(values.kind) === "own_company") {
      return { state: "review", reasons: ["Works through a company. Decide who must check, and record it"] };
    }
    return { state: "stop", reasons: ["No right-to-work check recorded"] };
  }

  const ended = endState(text(values.permission_ends), today);
  if (ended?.state === "stop") return ended;

  const gaps: string[] = [];
  if (!checkedOn) gaps.push("The date of the check is missing");
  else if (starts && checkedOn > starts) gaps.push("The check was done after they started");
  if (!text(values.check_route)) gaps.push("How they were checked is missing");
  if (text(values.identity_matched) !== "yes") gaps.push("Nobody has confirmed the person matches the check");
  if (gaps.length > 0) return { state: "review", reasons: [...gaps, ...(ended?.reasons ?? [])] };
  return ended ?? { state: "cleared", reasons: [] };
}

const CONTRACTOR_TYPES: Record<string, ClearanceRow["type"]> = {
  own_company: "Own company",
  self_employed: "Subcontractor",
  agency: "Agency worker",
};
const ORDER: ClearanceState[] = ["stop", "review", "ending", "cleared"];

/** Everyone who works for the company now or soon, with the people who should not start at the top. */
export function getClearance(data: HrData, today = todayKey()): ClearanceRow[] {
  const checks = new Map(latestRightToWork(data).map((check) => [check.employee_id, check]));
  const employees = data.employees
    .filter((person) => isCurrentEmployee(person, today) || person.start_date > today)
    .filter((person) => person.employment_status !== "terminated")
    .map((person): ClearanceRow => {
      const check = checks.get(person.id);
      const result: Result = check?.checked_on
        ? (endState(check.expires_on ?? "", today) ?? { state: "cleared", reasons: [] })
        : { state: "stop", reasons: ["No right-to-work check recorded"] };
      return {
        ...result,
        id: person.id,
        name: fullName(person),
        type: "Employee",
        role: person.job_title,
        starts: person.start_date,
        checkedOn: check?.checked_on ?? null,
        route: check?.permission ?? null,
        ends: check?.expires_on ?? null,
        href: "/dashboard/hr/visa-status",
      };
    });
  const contractors = data.people_records
    .filter((record) => record.module === "contractors" && record.status !== "finished")
    .map(
      (record): ClearanceRow => ({
        ...contractorClearance(record.data, today),
        id: record.id,
        name: record.title,
        type: CONTRACTOR_TYPES[text(record.data.kind)] ?? "Subcontractor",
        role: text(record.data.role),
        starts: text(record.data.start_date) || null,
        checkedOn: text(record.data.checked_on) || null,
        route: CHECK_ROUTES[text(record.data.check_route)] ?? null,
        ends: text(record.data.permission_ends) || null,
        href: `/dashboard/hr/work/contractors/${record.id}`,
      }),
    );
  return [...contractors, ...employees].sort(
    (a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name),
  );
}
