import { z } from "zod";

export const UK_REGIONS = {
  "england-and-wales": "England & Wales",
  scotland: "Scotland",
  "northern-ireland": "Northern Ireland",
} as const;
export type UkRegion = keyof typeof UK_REGIONS;
export const isUkRegion = (value: unknown): value is UkRegion =>
  typeof value === "string" && Object.hasOwn(UK_REGIONS, value);

const division = z.object({ events: z.array(z.object({ title: z.string(), date: z.iso.date() })) });
export const bankHolidaySchema = z.object({
  "england-and-wales": division,
  scotland: division,
  "northern-ireland": division,
});

export interface BankHoliday {
  title: string;
  date: string;
}
export type BankHolidays = Record<UkRegion, BankHoliday[]>;

export const holidaysBetween = (holidays: BankHoliday[], from: string, to: string) =>
  holidays.filter(({ date }) => date >= from && date <= to);
