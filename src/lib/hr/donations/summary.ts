import { addDays, daysBetween } from "../format";
import { monthLabel, recentMonths } from "../metrics";
import type { IndustryRecord } from "../types";
import { giftAid, isOursToClaim } from "../work/charity";
import { num, text } from "../work/helpers";
import { platformName } from "./platforms";
import { ukPostcode } from "./read";

const roundPence = (value: number) => Math.round(value * 100) / 100;
export const sum = (rows: IndustryRecord[], value: (row: IndustryRecord) => number) =>
  roundPence(rows.reduce((total, row) => total + value(row), 0));

export const amountOf = (row: IndustryRecord) => num(row.data.amount);
export const giftAidOf = (row: IndustryRecord) => (hasArrived(row) ? giftAid(row.data) : 0);
/** Money that came in and stayed. Promises and returned gifts are not income. */
export const hasArrived = (row: IndustryRecord) => row.status === "received" || row.status === "claimed";
export const toClaim = (row: IndustryRecord) =>
  row.status === "received" && isOursToClaim(row.data) && amountOf(row) > 0;

/** The day the current UK tax year began. */
export function taxYearStart(today: string): string {
  const year = Number(today.slice(0, 4));
  return today >= `${year}-04-06` ? `${year}-04-06` : `${year - 1}-04-06`;
}

export const PERIODS = {
  "30": "Last 30 days",
  "365": "Last 12 months",
  tax: "This tax year",
  last_tax: "Last tax year",
  all: "All time",
} as const;
export type Period = keyof typeof PERIODS;

export function periodRange(period: Period, today: string): { from: string; to: string } {
  const start = taxYearStart(today);
  if (period === "30") return { from: addDays(today, -29), to: today };
  if (period === "365") return { from: addDays(today, -364), to: today };
  if (period === "tax") return { from: start, to: today };
  if (period === "last_tax") return { from: `${Number(start.slice(0, 4)) - 1}-04-06`, to: addDays(start, -1) };
  return { from: "0000-01-01", to: "9999-12-31" };
}

export const inPeriod = (row: IndustryRecord, { from, to }: { from: string; to: string }) =>
  text(row.data.received_on) >= from && text(row.data.received_on) <= to;

/** The same person, by email when there is one. People who gave without a name are never joined together. */
export function donorKey(row: IndustryRecord): string {
  const email = text(row.data.email).trim().toLowerCase();
  if (email) return email;
  const name = row.title.trim().toLowerCase();
  return name === "anonymous" ? row.id : `${name}|${text(row.data.postcode).toLowerCase()}`;
}

export function summarise(rows: IndustryRecord[]) {
  const income = rows.filter(hasArrived);
  const givers = new Map<string, number>();
  for (const row of income) givers.set(donorKey(row), (givers.get(donorKey(row)) ?? 0) + 1);
  const claimable = rows.filter(toClaim);
  return {
    count: income.length,
    received: sum(income, amountOf),
    fees: sum(income, (row) => num(row.data.fee)),
    giftAid: sum(income, giftAidOf),
    toClaim: sum(claimable, giftAidOf),
    toClaimCount: claimable.length,
    donors: givers.size,
    gaveAgain: [...givers.values()].filter((count) => count > 1).length,
  };
}

export function byPlatform(rows: IndustryRecord[]) {
  const totals = new Map<string, { amount: number; count: number }>();
  for (const row of rows.filter(hasArrived)) {
    const name = platformName(row.data.platform);
    const total = totals.get(name) ?? { amount: 0, count: 0 };
    totals.set(name, { amount: roundPence(total.amount + amountOf(row)), count: total.count + 1 });
  }
  return [...totals].map(([name, total]) => ({ name, ...total })).sort((a, b) => b.amount - a.amount);
}

export function byMonth(rows: IndustryRecord[], months: number) {
  const income = rows.filter(hasArrived);
  return recentMonths(months).map(({ first, last }) => {
    const gifts = income.filter((row) => inPeriod(row, { from: first, to: last }));
    return { month: monthLabel(first), amount: sum(gifts, amountOf), gifts: gifts.length };
  });
}

/** Splits a full name the way HMRC's form asks for it. */
export function splitName(full: string, title = "") {
  const words = full.trim().split(/\s+/);
  const known = /^(mr|mrs|ms|miss|mx|dr|rev|sir|lady|lord|prof)\.?$/i;
  const found = words.length > 1 && known.test(words[0]) ? (words.shift() ?? "") : title;
  // HMRC asks for a space in place of a hyphen in a surname.
  const last = words.length > 1 ? (words.pop() ?? "").replaceAll("-", " ") : "";
  return { title: found.replace(".", "").slice(0, 4), first: words.join(" ").slice(0, 35), last: last.slice(0, 35) };
}

export interface ClaimLine {
  row: IndustryRecord;
  cells: [title: string, first: string, last: string, house: string, postcode: string, date: string, amount: number];
}
export interface ClaimProblem {
  row: IndustryRecord;
  problem: string;
}

/** HMRC's form holds this many lines. */
export const CLAIM_LIMIT = 1000;
/** Gift Aid can be claimed for 4 years. Older gifts are pointed out, not guessed at. */
const CLAIM_YEARS = 4;

/** Sorts gifts into those ready for a Gift Aid claim and those missing something HMRC asks for. */
export function prepareClaim(rows: IndustryRecord[], today: string): { ready: ClaimLine[]; problems: ClaimProblem[] } {
  const ready: ClaimLine[] = [];
  const problems: ClaimProblem[] = [];
  for (const row of rows.filter(toClaim)) {
    const name = splitName(row.title, text(row.data.donor_title));
    const postcode = ukPostcode(row.data.postcode);
    const house = text(row.data.house).trim();
    const date = text(row.data.received_on);
    const missing = [
      !name.last && "a first and last name",
      !house && "a house name or number",
      !postcode && "a UK postcode",
      !row.data.declaration_on && "the declaration date",
    ].filter(Boolean);
    if (daysBetween(date, today) > CLAIM_YEARS * 365) {
      problems.push({ row, problem: "This gift may be too old to claim on. Check the deadline with HMRC." });
    } else if (missing.length > 0) problems.push({ row, problem: `Needs ${missing.join(", ")}.` });
    else {
      const [year, month, day] = date.split("-");
      ready.push({
        row,
        cells: [
          name.title,
          name.first,
          name.last,
          house,
          postcode ?? "",
          `${day}/${month}/${year.slice(2)}`,
          amountOf(row),
        ],
      });
    }
  }
  ready.sort((a, b) => text(a.row.data.received_on).localeCompare(text(b.row.data.received_on)));
  return { ready, problems };
}

/** Gifts that came back after their Gift Aid was claimed. HMRC must be told on the next claim. */
export const overclaimed = (rows: IndustryRecord[]) => rows.filter((row) => row.data.overclaimed === "yes");
