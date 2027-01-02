import { addDays } from "./format";

/** From this date an employee can claim unfair dismissal after six months instead of two years. */
export const SIX_MONTH_RULE_FROM = "2027-01-01";

export function addMonths(dateKey: string, months: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** The day six months is complete. Someone who starts on 1 January completes it on 30 June, not 1 July. */
export const sixMonthsComplete = (startDate: string) => addDays(addMonths(startDate, 6), -1);

export interface ServiceDates {
  /** Halfway: early enough to help someone improve. */
  checkIn: string;
  /** The last day for a decision. It leaves the one week of legal notice, which counts as time worked. */
  decideBy: string;
  /** The first day on which a dismissal could be claimed as unfair. */
  rightFrom: string;
}

/** The three dates to plan a probation around. For employees in England, Scotland and Wales. */
export function serviceDates(startDate: string): ServiceDates {
  const complete = sixMonthsComplete(startDate);
  return {
    checkIn: addMonths(startDate, 3),
    decideBy: addDays(complete, -8),
    rightFrom: complete > SIX_MONTH_RULE_FROM ? complete : SIX_MONTH_RULE_FROM,
  };
}
