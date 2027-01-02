import { addDays, formatDate, formatMoney, formatTime, startOfWeek, toDateKey, weekdayOf } from "./format";
import { leaveBalance, leaveDaysBetween, overlaps, shiftHours, timesheetHours } from "./metrics";
import type { Permissions } from "./permissions";
import type { Employee, Expense, HrData, LeaveRequest, Timesheet } from "./types";

export interface DayTile {
  date: string;
  isAsked: boolean;
}

interface DecisionText {
  id: string;
  employeeId: string;
  /** The question, said the way a person would say it. */
  title: string;
  kind: string;
  /** Whole weeks around the dates. Empty when a longer stretch reads better as words. */
  days: DayTile[];
  /** What helps someone decide. */
  facts: string[];
  /** Something to think about before saying yes. */
  warning: string | null;
  /** In the person's own words. */
  note: string | null;
}

export type Decision = DecisionText &
  (
    | { type: "leave"; request: LeaveRequest }
    | { type: "expense"; claim: Expense }
    | { type: "hours"; timesheets: Timesheet[] }
  );

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const MAX_TILE_DAYS = 14;

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const shortDate = (date: string) => formatDate(date, { weekday: "short", day: "numeric", month: "short" });
const tidy = (value: number) => String(Math.round(value * 100) / 100);

export function sayDays(days: number): string {
  if (days <= 0) return "time";
  if (days === 0.5) return "half a day";
  if (days === 1) return "a day";
  return `${WORDS[days] ?? tidy(days)} days`;
}

function sayNames(names: string[]): string {
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} others`;
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function weeksAround(from: string, to: string): DayTile[] {
  const first = startOfWeek(from);
  const last = addDays(startOfWeek(to), 6);
  const days: DayTile[] = [];
  for (let date = first; date <= last; date = addDays(date, 1)) {
    if (days.length === MAX_TILE_DAYS) return [];
    days.push({ date, isAsked: date >= from && date <= to });
  }
  return days;
}

function leaveDecision(data: HrData, can: Permissions, request: LeaveRequest, person: Employee): Decision {
  const name = person.first_name;
  const { starts_on: from, ends_on: to } = request;
  const asked = Number(request.requested_days);
  const leaveType = data.leave_types.find((type) => type.id === request.leave_type_id);
  const hasAllowance = leaveType?.annual_allowance_days != null;
  const others = data.leave_requests.filter(
    (row) => row.status === "approved" && row.employee_id !== person.id && overlaps(row, from, to),
  );
  const away = [...new Set(others.map((row) => row.employee_id))].map(
    (id) => data.employees.find((employee) => employee.id === id)?.first_name ?? "Someone who has left",
  );
  const shifts = data.shifts.filter((shift) => {
    const date = toDateKey(new Date(shift.starts_at));
    return shift.employee_id === person.id && shift.status !== "cancelled" && date >= from && date <= to;
  }).length;
  const { remaining } = leaveBalance(data, person.id, request.leave_type_id, from.slice(0, 4));
  const year = from.slice(0, 4);
  const after = remaining === null ? null : remaining - leaveDaysBetween(request, `${year}-01-01`, `${year}-12-31`);
  const days = weeksAround(from, to);

  const facts = [
    away.length > 0
      ? `${sayNames(away)} ${away.length === 1 ? "is" : "are"} also off then.`
      : can.manageHr
        ? "Nobody else is off then."
        : "Nobody else in your team is off then.",
  ];
  if (remaining !== null && after !== null && after >= 0) {
    facts.push(`${name} has ${plural(Number(tidy(remaining)), "day")} left, and ${tidy(after)} after this.`);
  }
  if (shifts > 0) facts.push(`${plural(shifts, "shift")} would need cover.`);

  return {
    type: "leave",
    request,
    id: `leave-${request.id}`,
    employeeId: person.id,
    title: hasAllowance ? `${name} wants ${sayDays(asked)} off.` : `${name} asked for ${sayDays(asked)} off.`,
    kind: `${leaveType?.name ?? "Leave"}, ${from === to ? shortDate(from) : `${shortDate(from)} to ${shortDate(to)}`}`,
    days,
    facts,
    warning:
      after !== null && after < 0
        ? `That is ${sayDays(Number(tidy(-after)))} more than ${name} has left this year.`
        : null,
    note: request.reason,
  };
}

function expenseDecision(data: HrData, claim: Expense, person: Employee): Decision {
  const year = claim.spent_on.slice(0, 4);
  const earlier = data.expenses.filter(
    (row) =>
      row.employee_id === person.id &&
      row.id !== claim.id &&
      row.spent_on.startsWith(year) &&
      ["approved", "paid"].includes(row.status),
  );
  const total = earlier.reduce((sum, row) => sum + Number(row.amount), 0);
  const twin = data.expenses.some(
    (row) =>
      row.id !== claim.id &&
      row.employee_id === person.id &&
      row.spent_on === claim.spent_on &&
      Number(row.amount) === Number(claim.amount) &&
      row.status !== "rejected",
  );
  return {
    type: "expense",
    claim,
    id: `expense-${claim.id}`,
    employeeId: person.id,
    title: `${person.first_name} spent ${formatMoney(Number(claim.amount))}.`,
    kind: `${claim.category}, ${shortDate(claim.spent_on)}`,
    days: [],
    facts: [
      total > 0
        ? `${person.first_name} has had ${formatMoney(total)} approved in ${year} so far.`
        : `Nothing else has been approved for ${person.first_name} in ${year}.`,
    ],
    warning: twin ? "There is another claim for the same amount on the same day. Check it is not a repeat." : null,
    note: claim.description,
  };
}

function hoursDecision(data: HrData, timesheets: Timesheet[], person: Employee): Decision {
  const rows = [...timesheets].sort((a, b) => a.work_date.localeCompare(b.work_date));
  const total = rows.reduce((sum, row) => sum + timesheetHours(row), 0);
  const dates = new Set(rows.map((row) => row.work_date));
  const planned = data.shifts
    .filter(
      (shift) =>
        shift.employee_id === person.id &&
        shift.status === "published" &&
        dates.has(toDateKey(new Date(shift.starts_at))),
    )
    .reduce((sum, shift) => sum + shiftHours(shift), 0);
  const facts = rows.map((row) => {
    const time = `${formatTime(row.clock_in)} to ${formatTime(row.clock_out)}`;
    const pause = row.break_minutes > 0 ? `, ${row.break_minutes} min break` : "";
    return `${shortDate(row.work_date)}: ${time}${pause}${row.task ? `. ${row.task}` : ""}`;
  });
  if (planned > 0)
    facts.push(`The rota had ${tidy(planned)} hours ${rows.length === 1 ? "that day" : "on those days"}.`);
  return {
    type: "hours",
    timesheets: rows,
    id: `hours-${person.id}-${startOfWeek(rows[0].work_date)}`,
    employeeId: person.id,
    title: `${person.first_name} worked ${tidy(total)} ${total === 1 ? "hour" : "hours"}.`,
    kind: `Hours to check, week of ${shortDate(startOfWeek(rows[0].work_date))}`,
    days: [],
    facts,
    warning: null,
    note: null,
  };
}

/**
 * Everything this person can say yes or no to, soonest first.
 * Their own requests are left out, because someone else should decide those.
 */
export function getDecisions(data: HrData, can: Permissions, ownEmployeeId: string | null): Decision[] {
  const people = new Map(data.employees.map((person) => [person.id, person]));
  const others = <T extends { employee_id: string }>(rows: T[]) =>
    rows.flatMap((row) => {
      const person = people.get(row.employee_id);
      return person && person.id !== ownEmployeeId ? [{ row, person }] : [];
    });

  const leave = can.review
    ? others(data.leave_requests.filter((row) => row.status === "pending"))
        .sort((a, b) => a.row.starts_on.localeCompare(b.row.starts_on))
        .map(({ row, person }) => leaveDecision(data, can, row, person))
    : [];
  const expenses = can.reviewExpenses
    ? others(data.expenses.filter((row) => row.status === "submitted"))
        .sort((a, b) => a.row.spent_on.localeCompare(b.row.spent_on))
        .map(({ row, person }) => expenseDecision(data, row, person))
    : [];
  const weeks = new Map<string, { person: Employee; rows: Timesheet[] }>();
  if (can.reviewTimesheets) {
    for (const { row, person } of others(data.timesheets.filter((entry) => entry.status === "submitted"))) {
      const key = `${startOfWeek(row.work_date)}-${person.id}`;
      const week = weeks.get(key) ?? { person, rows: [] };
      week.rows.push(row);
      weeks.set(key, week);
    }
  }
  const hours = [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, { person, rows }]) => hoursDecision(data, rows, person));

  return [...leave, ...expenses, ...hours];
}

/** The records with those decisions taken out, so nothing is listed twice. */
export function withoutDecisions(data: HrData, decisions: Decision[]): HrData {
  const shown = new Set(
    decisions.flatMap((decision) => {
      if (decision.type === "leave") return [decision.request.id];
      return decision.type === "expense" ? [decision.claim.id] : decision.timesheets.map((row) => row.id);
    }),
  );
  const rest = <T extends { id: string }>(rows: T[]) => rows.filter((row) => !shown.has(row.id));
  return {
    ...data,
    leave_requests: rest(data.leave_requests),
    expenses: rest(data.expenses),
    timesheets: rest(data.timesheets),
  };
}

export const isWeekend = (date: string) => [0, 6].includes(weekdayOf(date));
