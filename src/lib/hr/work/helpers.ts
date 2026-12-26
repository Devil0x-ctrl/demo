import { daysBetween, formatDate } from "../format";
import type { WorkValues } from "../types";
import type { WorkCheck, WorkOption } from "./types";

/** Reads a number whether it was typed in a form or saved in the database. */
export const num = (value: string | number | null | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const text = (value: string | number | null | undefined): string => String(value ?? "");

export const roundPounds = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const options = (...pairs: [value: string, label: string, description?: string][]): WorkOption[] =>
  pairs.map(([value, label, description]) => ({ value, label, description }));

export const is =
  (field: string, ...allowed: string[]) =>
  (values: WorkValues) =>
    allowed.includes(text(values[field]));

/** The same day a number of months later, or the last day of a shorter month. */
export function addMonths(dateKey: string, months: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** A check that must be repeated, such as a gas safety check every 12 months. */
export function repeatCheck(
  name: string,
  last: string | number | null | undefined,
  months: number,
  today: string,
  source?: string,
): WorkCheck {
  let every = `every ${months} months`;
  if (months === 12) every = "every year";
  else if (months % 12 === 0) every = `every ${months / 12} years`;
  if (!last) return { level: "urgent", title: `${name} not recorded`, detail: `It is needed ${every}.`, source };
  return dateCheck(name, addMonths(text(last), months), today, source);
}

export function dateCheck(name: string, due: string, today: string, source?: string): WorkCheck {
  const days = daysBetween(today, due);
  if (days < 0)
    return { level: "urgent", title: `${name} overdue`, detail: `It was due on ${formatDate(due)}.`, source };
  if (days <= 30) {
    return { level: "soon", title: `${name} due soon`, detail: `Due on ${formatDate(due)}.`, source };
  }
  return { level: "ok", title: `${name} up to date`, detail: `Next due on ${formatDate(due)}.`, source };
}
