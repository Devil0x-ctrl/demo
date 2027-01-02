import { addDays, daysBetween, formatDate, startOfWeek, todayKey, weekdayOf } from "./format";
import type { Employee, HrData, LeaveRequest, PayFrequency, PayRate, Shift, Timesheet } from "./types";

export const fullName = (employee: Pick<Employee, "first_name" | "last_name"> | undefined) =>
  employee ? `${employee.first_name} ${employee.last_name}` : "Former employee";

export function isCurrentEmployee(employee: Employee, on = todayKey()): boolean {
  return (
    employee.start_date <= on &&
    (!employee.end_date || employee.end_date >= on) &&
    (employee.employment_status !== "terminated" || Boolean(employee.end_date))
  );
}

/** Monday to Friday. Pass bank holidays to leave those out too. */
export function countWorkingDays(from: string, to: string, holidays?: ReadonlySet<string>): number {
  let count = 0;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const weekday = weekdayOf(day);
    if (weekday !== 0 && weekday !== 6 && !holidays?.has(day)) count += 1;
  }
  return count;
}

export const overlaps = (request: LeaveRequest, from: string, to: string) =>
  request.starts_on <= to && request.ends_on >= from;

export function approvedLeaveBetween(data: HrData, from: string, to: string) {
  return data.leave_requests.filter((request) => request.status === "approved" && overlaps(request, from, to));
}

export function isOnLeave(data: HrData, employeeId: string, date: string): boolean {
  return approvedLeaveBetween(data, date, date).some((request) => request.employee_id === employeeId);
}

/** The part of someone's leave that falls between two dates. Leave across New Year belongs to both years. */
export function leaveDaysBetween(request: LeaveRequest, from: string, to: string): number {
  if (!overlaps(request, from, to)) return 0;
  const first = request.starts_on > from ? request.starts_on : from;
  const last = request.ends_on < to ? request.ends_on : to;
  const all = countWorkingDays(request.starts_on, request.ends_on);
  // Leave can be only at a weekend, for people who work then. It is shared by calendar days instead.
  const share = all
    ? countWorkingDays(first, last) / all
    : (daysBetween(first, last) + 1) / (daysBetween(request.starts_on, request.ends_on) + 1);
  return Math.round(Number(request.requested_days) * share * 2) / 2;
}

/** Days used, awaiting approval and remaining in the calendar year. */
export function leaveBalance(data: HrData, employeeId: string, leaveTypeId: string, year = todayKey().slice(0, 4)) {
  const allowance = data.leave_types.find((type) => type.id === leaveTypeId)?.annual_allowance_days ?? null;
  const total = (status: LeaveRequest["status"]) =>
    data.leave_requests
      .filter(
        (request) =>
          request.employee_id === employeeId && request.leave_type_id === leaveTypeId && request.status === status,
      )
      .reduce((sum, request) => sum + leaveDaysBetween(request, `${year}-01-01`, `${year}-12-31`), 0);
  const used = total("approved");
  const pending = total("pending");
  return { allowance, used, pending, remaining: allowance === null ? null : Number(allowance) - used };
}

export function timesheetHours(timesheet: Timesheet): number {
  if (!timesheet.clock_in || !timesheet.clock_out) return 0;
  const minutes = (Date.parse(timesheet.clock_out) - Date.parse(timesheet.clock_in)) / 60_000;
  return Math.max(0, Math.floor(minutes) - timesheet.break_minutes) / 60;
}

export function shiftHours(shift: Shift): number {
  const minutes = (Date.parse(shift.ends_at) - Date.parse(shift.starts_at)) / 60_000;
  return Math.max(0, minutes - shift.unpaid_break_minutes) / 60;
}

export function currentPayRate(data: HrData, employeeId: string, on = todayKey()): PayRate | undefined {
  return data.pay_rates
    .filter(
      (rate) =>
        rate.employee_id === employeeId && rate.effective_from <= on && (!rate.effective_to || rate.effective_to >= on),
    )
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0];
}

export const PERIODS_PER_YEAR: Record<PayFrequency, number> = {
  weekly: 52,
  fortnightly: 26,
  four_weekly: 13,
  monthly: 12,
};

/** The tiny extra stops a half penny being lost to the way computers store decimals. */
const roundPence = (value: number) => Math.round(value * 100 + 1e-6) / 100;

const plain = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;

/**
 * Gross pay for one period, before tax, National Insurance, pension and any other deduction.
 * Each working day and each timesheet uses the rate that applied on that day, so a rise part-way through is only
 * paid from its own date. Salaries are shared by working days for people who start or leave part-way through.
 */
export function calculateGrossPay(data: HrData, employee: Employee, start: string, end: string) {
  const firstDay = employee.start_date > start ? employee.start_date : start;
  const lastDay = employee.end_date && employee.end_date < end ? employee.end_date : end;
  const rates = data.pay_rates.filter(
    (rate) =>
      rate.employee_id === employee.id &&
      rate.effective_from <= lastDay &&
      (!rate.effective_to || rate.effective_to >= firstDay),
  );
  if (rates.length === 0) return { gross: 0, note: "No pay rate recorded" };
  const rateOn = (day: string) => currentPayRate({ ...data, pay_rates: rates }, employee.id, day);

  const total = countWorkingDays(start, end);
  let salary = 0;
  let salariedDays = 0;
  const salaries = new Set<string>();
  for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) {
    if (countWorkingDays(day, day) === 0) continue;
    const rate = rateOn(day);
    if (!rate || rate.annual_salary === null) continue;
    salary += Number(rate.annual_salary) / PERIODS_PER_YEAR[rate.pay_frequency] / total;
    salariedDays += 1;
    salaries.add(rate.id);
  }

  let minutes = 0;
  let wages = 0;
  for (const timesheet of data.timesheets) {
    const { work_date: day } = timesheet;
    if (timesheet.employee_id !== employee.id || timesheet.status !== "approved" || day < start || day > end) continue;
    const rate = rateOn(day);
    if (!rate || rate.annual_salary !== null) continue;
    const worked = Math.round(timesheetHours(timesheet) * 60);
    minutes += worked;
    wages += (worked * Number(rate.hourly_rate ?? 0)) / 60;
  }

  const notes: string[] = [];
  if (salariedDays > 0) notes.push(salariedDays >= total ? "Salary" : `Salary, ${salariedDays} of ${total} days`);
  if (salaries.size > 1) notes.push("pay changed part-way through");
  if (minutes > 0 || salariedDays === 0) notes.push(`${(minutes / 60).toFixed(2)} approved hours`);

  // Whether and how to adjust for leave depends on the contract, so it is pointed out and never guessed.
  const leaveDays = (isPaid: boolean) =>
    data.leave_requests
      .filter(
        (request) =>
          request.employee_id === employee.id &&
          request.status === "approved" &&
          data.leave_types.find((type) => type.id === request.leave_type_id)?.is_paid === isPaid,
      )
      .reduce((sum, request) => sum + leaveDaysBetween(request, firstDay, lastDay), 0);
  const unpaid = salariedDays > 0 ? leaveDays(false) : 0;
  const paid = salariedDays === 0 ? leaveDays(true) : 0;
  if (unpaid > 0) notes.push(`CHECK: ${plain(unpaid, "day")} of unpaid leave not taken off`);
  if (paid > 0) notes.push(`CHECK: ${plain(paid, "day")} of paid leave not added`);
  return { gross: roundPence(salary + wages), note: notes.join(", ") };
}

export interface PayRunGaps {
  /** Employed in the period, but left out because nobody recorded what they are paid. */
  noRate: string[];
  /** Hours in the period that are not approved, so they are not paid. */
  waiting: number;
  /** People whose pay needs a look because of leave. */
  toCheck: string[];
  /** Hours approved after the run was made. */
  changed: string[];
}

/** What could make a draft pay run wrong. Shown before anyone approves it. */
export function findPayRunGaps(data: HrData, run: HrData["pay_runs"][number]): PayRunGaps {
  const { period_start: start, period_end: end } = run;
  const items = data.pay_run_items.filter((item) => item.pay_run_id === run.id);
  const personOf = new Map(data.employees.map((person) => [person.id, person]));
  const employed = data.employees.filter(
    (person) =>
      person.start_date <= end &&
      (!person.end_date || person.end_date >= start) &&
      (person.employment_status !== "terminated" || Boolean(person.end_date)),
  );
  const names = (ids: string[]) => ids.map((id) => fullName(personOf.get(id)));
  return {
    noRate: employed.filter((person) => !data.pay_rates.some((rate) => rate.employee_id === person.id)).map(fullName),
    waiting: data.timesheets.filter(
      (row) => row.status === "submitted" && row.work_date >= start && row.work_date <= end,
    ).length,
    toCheck: names(items.filter((item) => item.notes?.includes("CHECK:")).map((item) => item.employee_id)),
    changed: names(
      items
        .filter((item) => {
          const person = personOf.get(item.employee_id);
          // Amounts someone typed in by hand have their own reason, and are left alone.
          if (!person || !/Salary|approved hours/.test(item.notes ?? "")) return false;
          return calculateGrossPay(data, person, start, end).gross !== Number(item.gross_pay);
        })
        .map((item) => item.employee_id),
    ),
  };
}

export interface AttentionItem {
  id: string;
  title: string;
  detail: string;
  href: string;
  urgent: boolean;
}

export function getAttentionItems(data: HrData): AttentionItem[] {
  const today = todayKey();
  const items: AttentionItem[] = [];
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const add = (count: number, id: string, title: string, detail: string, href: string, urgent = false) => {
    if (count > 0) items.push({ id, title, detail, href: `/dashboard/hr/${href}`, urgent });
  };
  const current = data.employees.filter((employee) => isCurrentEmployee(employee));
  const currentIds = new Set(current.map((employee) => employee.id));

  const latestChecks = latestRightToWork(data).filter((check) => currentIds.has(check.employee_id));
  const expired = latestChecks.filter((check) => check.expires_on && check.expires_on < today).length;
  const expiring = latestChecks.filter(
    (check) => check.expires_on && check.expires_on >= today && daysBetween(today, check.expires_on) <= 60,
  ).length;
  const checked = new Set(latestChecks.map((check) => check.employee_id));
  const unchecked = current.filter((employee) => !checked.has(employee.id)).length;
  const pendingLeave = data.leave_requests.filter((request) => request.status === "pending").length;
  const pendingTime = data.timesheets.filter((timesheet) => timesheet.status === "submitted").length;
  const pendingExpenses = data.expenses.filter((expense) => expense.status === "submitted").length;
  const overdueTasks = data.onboarding_tasks.filter(
    (task) => !task.completed_at && task.due_on && task.due_on < today,
  ).length;

  add(expired, "rtw-expired", `${plural(expired, "right-to-work date")} passed`, "Check now", "visa-status", true);
  add(expiring, "rtw-soon", `${plural(expiring, "right-to-work date")} due`, "Within 60 days", "visa-status");
  add(
    unchecked,
    "rtw-none",
    `${unchecked} ${unchecked === 1 ? "person" : "people"} without a recorded check`,
    "Right to work",
    "visa-status",
    true,
  );
  add(pendingLeave, "leave", `${plural(pendingLeave, "leave request")} to review`, "Leave & absence", "leave");
  add(pendingTime, "time", `${plural(pendingTime, "timesheet")} to approve`, "Attendance", "attendance");
  add(pendingExpenses, "expenses", `${plural(pendingExpenses, "expense claim")} to review`, "Expenses", "expenses");
  add(overdueTasks, "tasks", `${plural(overdueTasks, "onboarding task")} overdue`, "Onboarding", "onboarding");
  return items;
}

/** The most recent check for each employee. */
export function latestRightToWork(data: HrData) {
  const latest = new Map<string, HrData["right_to_work_checks"][number]>();
  for (const check of data.right_to_work_checks) {
    const existing = latest.get(check.employee_id);
    if (!existing || (check.checked_on ?? "") > (existing.checked_on ?? "")) latest.set(check.employee_id, check);
  }
  return [...latest.values()];
}

export const monthLabel = (first: string) => formatDate(first, { month: "short", year: "numeric" });

/** The first and last day of each month, oldest first and ending with this month. */
export function recentMonths(months: number) {
  const [year, month] = todayKey().split("-").map(Number);
  return Array.from({ length: months }, (_, index) => ({
    first: new Date(Date.UTC(year, month - months + index, 1)).toISOString().slice(0, 10),
    last: new Date(Date.UTC(year, month - months + index + 1, 0)).toISOString().slice(0, 10),
  }));
}

/** Hours worked in each of the last weeks. Rejected timesheets are left out. */
export function weeklyHours(data: HrData, weeks = 8) {
  const thisWeek = startOfWeek(todayKey());
  const hours = (from: string, status: Timesheet["status"]) =>
    data.timesheets
      .filter((row) => row.status === status && row.work_date >= from && row.work_date < addDays(from, 7))
      .reduce((sum, row) => sum + timesheetHours(row), 0);
  return Array.from({ length: weeks }, (_, index) => {
    const from = addDays(thisWeek, (index - weeks + 1) * 7);
    return {
      from,
      week: formatDate(from, { day: "numeric", month: "short" }),
      approved: roundPence(hours(from, "approved")),
      waiting: roundPence(hours(from, "submitted")),
    };
  });
}

/** Approved leave in each month. Leave across two months is shared by its working days in each. */
export function monthlyLeave(data: HrData, months = 6) {
  const approved = data.leave_requests.filter((request) => request.status === "approved");
  return recentMonths(months).map(({ first, last }) => {
    const days = approved.reduce((sum, request) => sum + leaveDaysBetween(request, first, last), 0);
    return { month: monthLabel(first), days: Math.round(days * 10) / 10 };
  });
}

/** Issued invoices by invoice date, before VAT. */
export function monthlyInvoiced(data: HrData, months = 6) {
  const issued = data.invoices.filter((invoice) => invoice.status === "issued" || invoice.status === "paid");
  return recentMonths(months).map(({ first, last }) => {
    const rows = issued.filter((invoice) => invoice.issue_date >= first && invoice.issue_date <= last);
    return {
      month: monthLabel(first),
      invoices: rows.length,
      amount: roundPence(rows.reduce((sum, invoice) => sum + Number(invoice.net), 0)),
    };
  });
}

export function headcountTrend(data: HrData, months = 6) {
  return recentMonths(months).map(({ first, last }) => {
    const inMonth = (date: string | null) => Boolean(date && date >= first && date <= last);
    return {
      month: monthLabel(first),
      headcount: data.employees.filter((employee) => employee.start_date <= last && isCurrentEmployee(employee, last))
        .length,
      starters: data.employees.filter((employee) => inMonth(employee.start_date)).length,
      leavers: data.employees.filter((employee) => inMonth(employee.end_date)).length,
    };
  });
}

export function departmentSummary(data: HrData) {
  const yearStart = `${todayKey().slice(0, 4)}-01-01`;
  const today = todayKey();
  const departments = new Map<string, Employee[]>();
  for (const employee of data.employees.filter((person) => isCurrentEmployee(person))) {
    const key = employee.department ?? "Unassigned";
    departments.set(key, [...(departments.get(key) ?? []), employee]);
  }
  return [...departments]
    .map(([department, people]) => {
      const ids = new Set(people.map((person) => person.id));
      const rates = people.map((person) => currentPayRate(data, person.id));
      return {
        department,
        people: people.length,
        leaveDays: approvedLeaveBetween(data, yearStart, today)
          .filter((request) => ids.has(request.employee_id))
          .reduce((sum, request) => sum + Number(request.requested_days), 0),
        annualSalaries: rates.reduce((sum, rate) => sum + Number(rate?.annual_salary ?? 0), 0),
        hourlyPaid: rates.filter((rate) => rate?.hourly_rate !== null && rate !== undefined).length,
      };
    })
    .sort((a, b) => b.people - a.people);
}
