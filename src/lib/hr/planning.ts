import { addDays, daysBetween } from "./format";
import { invoiceBalance } from "./invoice";
import { currentPayRate, isCurrentEmployee } from "./metrics";
import type { HrData } from "./types";
import { billTotal } from "./work/finance";
import { addMonths, num, roundPounds, text } from "./work/helpers";

export const PLANS = [
  { value: "expected", label: "Expected" },
  { value: "growth", label: "Growth" },
  { value: "cautious", label: "Cautious" },
] as const;
export type Plan = (typeof PLANS)[number]["value"];

export interface PlanMonth {
  month: string;
  people: number;
  cost: number;
}

/** People and salary cost for the next 12 months. Hourly staff count as people but not in the cost. */
export function workforcePlan(data: HrData, plan: Plan, extraCostPercent: number, today: string): PlanMonth[] {
  const firstDay = `${today.slice(0, 7)}-01`;
  const roles = data.people_records.filter(
    (row) =>
      row.module === "planned_roles" &&
      ["idea", "approved"].includes(row.status) &&
      ["expected", plan].includes(text(row.data.plan)),
  );
  return Array.from({ length: 12 }, (_, index) => {
    const month = addMonths(firstDay, index);
    const lastDay = addDays(addMonths(month, 1), -1);
    const on = lastDay < today ? today : lastDay;
    const staff = data.employees.filter((person) => isCurrentEmployee(person, on));
    let people = staff.length;
    let salaries = staff.reduce((sum, person) => sum + num(currentPayRate(data, person.id, on)?.annual_salary), 0);
    for (const role of roles) {
      if (text(role.data.start_date) > lastDay) continue;
      const direction = role.data.kind === "remove" ? -1 : 1;
      people += direction;
      salaries += direction * num(role.data.salary);
    }
    return {
      month,
      people: Math.max(0, people),
      cost: roundPounds((Math.max(0, salaries) / 12) * (1 + extraCostPercent / 100)),
    };
  });
}

export interface CashWeek {
  starts: string;
  moneyIn: number;
  moneyOut: number;
  balance: number;
}

/** Expected money in and out over 13 weeks. Late items are expected this week. */
export function cashForecast(
  data: HrData,
  startBalance: number,
  monthlyWages: number,
  payDay: number,
  today: string,
): CashWeek[] {
  const horizon = addDays(today, 13 * 7);
  const moneyIn = data.invoices
    .filter((invoice) => invoice.status === "issued")
    .map((invoice) => ({ on: invoice.due_date, amount: invoiceBalance(invoice) }));
  const moneyOut = data.finance_records
    .filter((row) => row.module === "bills" && ["received", "approved"].includes(row.status))
    .map((row) => ({ on: text(row.data.due_on), amount: billTotal(row.data) }));
  for (let index = 0; index < 5; index += 1) {
    const month = addMonths(`${today.slice(0, 7)}-01`, index);
    const lastDay = Number(addDays(addMonths(month, 1), -1).slice(8));
    const on = `${month.slice(0, 8)}${String(Math.min(payDay, lastDay)).padStart(2, "0")}`;
    if (on >= today && on < horizon) moneyOut.push({ on, amount: monthlyWages });
  }
  const weekOf = (date: string) => Math.max(0, Math.floor(daysBetween(today, date) / 7));
  const add = (items: { on: string; amount: number }[], week: number) =>
    roundPounds(items.filter((item) => weekOf(item.on) === week).reduce((sum, item) => sum + item.amount, 0));
  let balance = startBalance;
  return Array.from({ length: 13 }, (_, week) => {
    const weekIn = add(moneyIn, week);
    const weekOut = add(moneyOut, week);
    balance = roundPounds(balance + weekIn - weekOut);
    return { starts: addDays(today, week * 7), moneyIn: weekIn, moneyOut: weekOut, balance };
  });
}

/** Pay after a percentage rise, rounded to the pound for salaries and the penny for hourly rates. */
export const raisedPay = (amount: number, percent: number, isHourly: boolean) =>
  isHourly ? roundPounds(amount * (1 + percent / 100)) : Math.round(amount * (1 + percent / 100));

export interface OrgNode {
  id: string;
  reports: OrgNode[];
}

/** Turns the list of managers into a tree. Loops and missing managers are placed at the top, so nobody disappears. */
export function buildOrgTree(people: { id: string; manager_employee_id: string | null }[]): OrgNode[] {
  const known = new Map(people.map((person) => [person.id, person.manager_employee_id]));
  const leadsToTop = (id: string) => {
    const seen = new Set<string>();
    let current: string | null | undefined = id;
    while (current && known.has(current)) {
      if (seen.has(current)) return false;
      seen.add(current);
      current = known.get(current);
    }
    return true;
  };
  const isTop = (id: string) => {
    const manager = known.get(id);
    return !manager || !known.has(manager) || !leadsToTop(id);
  };
  const build = (id: string): OrgNode => ({
    id,
    reports: people
      .filter((person) => person.manager_employee_id === id && !isTop(person.id))
      .map((person) => build(person.id)),
  });
  return people.filter((person) => isTop(person.id)).map((person) => build(person.id));
}
