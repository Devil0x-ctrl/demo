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

/** Days used, awaiting approval and remaining in the calendar year. */
export function leaveBalance(data: HrData, employeeId: string, leaveTypeId: string, year = todayKey().slice(0, 4)) {
  const allowance = data.leave_types.find((type) => type.id === leaveTypeId)?.annual_allowance_days ?? null;
  const total = (status: LeaveRequest["status"]) =>
    data.leave_requests
      .filter(
        (request) =>
          request.employee_id === employeeId &&
          request.leave_type_id === leaveTypeId &&
          request.status === status &&
          request.starts_on.startsWith(year),
      )
      .reduce((sum, request) => sum + Number(request.requested_days), 0);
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

const roundPence = (value: number) => Math.round(value * 100) / 100;

/**
 * Gross pay for one period, before tax, National Insurance, pension and any other deduction.
 * Salaries are pro-rated by working days for people who start or leave part-way through.
 */
export function calculateGrossPay(data: HrData, employee: Employee, start: string, end: string) {
  const lastDay = employee.end_date && employee.end_date < end ? employee.end_date : end;
  const rate = currentPayRate(data, employee.id, lastDay);
  if (!rate) return { gross: 0, note: "No pay rate recorded" };

  if (rate.annual_salary !== null) {
    const full = Number(rate.annual_salary) / PERIODS_PER_YEAR[rate.pay_frequency];
    const firstDay = employee.start_date > start ? employee.start_date : start;
    const worked = countWorkingDays(firstDay, lastDay);
    const total = countWorkingDays(start, end);
    if (worked >= total) return { gross: roundPence(full), note: "Salary" };
    return { gross: roundPence(total ? (full * worked) / total : 0), note: `Salary, ${worked} of ${total} days` };
  }

  const hours = data.timesheets
    .filter(
      (timesheet) =>
        timesheet.employee_id === employee.id &&
        timesheet.status === "approved" &&
        timesheet.work_date >= start &&
        timesheet.work_date <= end,
    )
    .reduce((sum, timesheet) => sum + timesheetHours(timesheet), 0);
  return { gross: roundPence(hours * Number(rate.hourly_rate ?? 0)), note: `${hours.toFixed(2)} approved hours` };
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
    const days = approved
      .filter((request) => overlaps(request, first, last))
      .reduce((sum, request) => {
        const from = request.starts_on > first ? request.starts_on : first;
        const to = request.ends_on < last ? request.ends_on : last;
        const all = countWorkingDays(request.starts_on, request.ends_on);
        // Leave can be only at a weekend, for people who work then. It is shared by calendar days instead.
        const share = all
          ? countWorkingDays(from, to) / all
          : (daysBetween(from, to) + 1) / (daysBetween(request.starts_on, request.ends_on) + 1);
        return sum + Number(request.requested_days) * share;
      }, 0);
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
