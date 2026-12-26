import { addDays, daysBetween, todayKey } from "./format";
import { fullName, isCurrentEmployee, latestRightToWork, timesheetHours } from "./metrics";
import type { Employee, HrData } from "./types";

/** From this date an employee can claim unfair dismissal after six months instead of two years. */
export const SIX_MONTH_RULE_FROM = "2027-01-01";
/** Update this when the rules below are next compared with Acas and GOV.UK. */
export const RULES_CHECKED_ON = "2026-12-26";
const REFERENCE_WEEKS = 17;
const WEEKLY_LIMIT = 48;

export function addMonths(dateKey: string, months: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** People still on probation who are close to, or past, six months' service. */
export function getServiceReviews(data: HrData, today = todayKey()) {
  return data.employees
    .filter((person) => person.employment_status === "probation" && isCurrentEmployee(person, today))
    .map((person) => {
      const sixMonths = addMonths(person.start_date, 6);
      return { person, sixMonths, daysLeft: daysBetween(today, sixMonths) };
    })
    .filter(({ daysLeft }) => daysLeft <= 90)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export interface EmployerCheck {
  id: string;
  title: string;
  why: string;
  passed: boolean;
  result: string;
  people: string[];
  action: { label: string; href: string };
  source: { label: string; href: string };
}

const ACAS_CHANGES = { label: "Acas", href: "https://www.acas.org.uk/employment-rights-act-2025" };
const count = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;
const names = (people: Employee[]) => people.map(fullName);

export function getEmployerChecks(data: HrData, today = todayKey()): EmployerCheck[] {
  const current = data.employees.filter((person) => isCurrentEmployee(person, today));

  const reviews = getServiceReviews(data, today).filter(({ daysLeft }) => daysLeft <= 30);

  const contracted = new Set(
    data.employee_documents.filter((row) => row.category === "Contract").map((row) => row.employee_id),
  );
  const withoutContract = current.filter((person) => !contracted.has(person.id));

  const checks = new Map(latestRightToWork(data).map((check) => [check.employee_id, check]));
  const rightToWork = current.filter((person) => {
    const check = checks.get(person.id);
    return !check?.checked_on || Boolean(check.expires_on && check.expires_on < today);
  });

  const harassmentPolicy = data.policies.some(
    (policy) => policy.status === "published" && /harass/i.test(`${policy.title} ${policy.category}`),
  );

  const windowStart = addDays(today, -REFERENCE_WEEKS * 7);
  const longHours = current.filter((person) => {
    const hours = data.timesheets
      .filter((row) => row.employee_id === person.id && row.work_date > windowStart && row.work_date <= today)
      .reduce((sum, row) => sum + timesheetHours(row), 0);
    const weeks = Math.min(REFERENCE_WEEKS, Math.max(1, daysBetween(person.start_date, today) / 7));
    return hours / weeks > WEEKLY_LIMIT;
  });

  const isInsured = data.company_records.some(
    (record) =>
      /employers?.{0,2} liability/i.test(record.name) && Boolean(record.expires_on && record.expires_on >= today),
  );

  const recordsLeave = data.leave_types.some((type) => type.annual_allowance_days !== null);

  return [
    {
      id: "service",
      title: "Six-month reviews",
      why: "From 1 January 2027, employees can claim unfair dismissal after six months instead of two years. Finish fair, written probation reviews before then.",
      passed: reviews.length === 0,
      result:
        reviews.length === 0
          ? "Nobody needs a decision in the next 30 days."
          : `${count(reviews.length, "person needs", "people need")} a decision within 30 days or already ${reviews.length === 1 ? "has" : "have"} six months' service.`,
      people: names(reviews.map(({ person }) => person)),
      action: { label: "Prepare a review", href: "/dashboard/hr/ai-workspace/hrbp" },
      source: ACAS_CHANGES,
    },
    {
      id: "insurance",
      title: "Employers' liability insurance",
      why: "Required as soon as you employ someone, with cover of at least £5 million. A few family businesses are exempt.",
      passed: isInsured,
      result: isInsured ? "An in-date policy is recorded." : "No in-date policy is recorded.",
      people: [],
      action: { label: "Open insurance", href: "/dashboard/hr/company-records" },
      source: { label: "GOV.UK", href: "https://www.gov.uk/employers-liability-insurance" },
    },
    {
      id: "holiday",
      title: "Holiday records",
      why: "Since 6 April 2026, employers must keep annual leave and holiday pay records for six years.",
      passed: recordsLeave,
      result: recordsLeave
        ? "Leave is recorded and you can export it from this page. Keep holiday pay calculations with your payroll records."
        : "No leave type has a yearly allowance, so holiday cannot be tracked.",
      people: [],
      action: { label: "Open leave", href: "/dashboard/hr/leave" },
      source: ACAS_CHANGES,
    },
    {
      id: "harassment",
      title: "Preventing sexual harassment",
      why: "Since 30 October 2026, employers must take all reasonable steps to prevent it, including by customers and other third parties. A policy is one step, not the whole duty.",
      passed: harassmentPolicy,
      result: harassmentPolicy ? "A harassment policy is published." : "No published policy mentions harassment.",
      people: [],
      action: { label: "Open policies", href: "/dashboard/hr/policies" },
      source: ACAS_CHANGES,
    },
    {
      id: "right-to-work",
      title: "Right to work",
      why: "Check everyone before they start, and again before time-limited permission runs out. Some EU staff who came to the UK before 1 July 2021 do not need a check.",
      passed: rightToWork.length === 0,
      result:
        rightToWork.length === 0
          ? "Every current employee has an in-date check recorded."
          : `${count(rightToWork.length, "person has", "people have")} no check recorded, or a date that has passed.`,
      people: names(rightToWork),
      action: { label: "Open register", href: "/dashboard/hr/visa-status" },
      source: { label: "GOV.UK", href: "https://www.gov.uk/check-job-applicant-right-to-work" },
    },
    {
      id: "contracts",
      title: "Written terms",
      why: "Employees and workers must get the main terms of their job in writing on or before their first day.",
      passed: withoutContract.length === 0,
      result:
        withoutContract.length === 0
          ? "Everyone has a contract on record."
          : `${count(withoutContract.length, "person has", "people have")} no contract on record here.`,
      people: names(withoutContract),
      action: { label: "Open documents", href: "/dashboard/hr/documents" },
      source: { label: "GOV.UK", href: "https://www.gov.uk/employment-contracts-and-conditions" },
    },
    {
      id: "hours",
      title: "Weekly working hours",
      why: "Most people cannot average more than 48 hours a week over 17 weeks unless they have opted out. Under-18s have stricter limits.",
      passed: longHours.length === 0,
      result:
        longHours.length === 0
          ? "Nobody averages over 48 hours in recorded timesheets."
          : `${count(longHours.length, "person averages", "people average")} over 48 hours. Check for a signed opt-out.`,
      people: names(longHours),
      action: { label: "Open timesheets", href: "/dashboard/hr/attendance" },
      source: { label: "GOV.UK", href: "https://www.gov.uk/maximum-weekly-working-hours" },
    },
  ];
}
