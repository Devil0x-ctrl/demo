import { addDays, formatDate, formatMoneyWhole } from "../format";
import type { WorkRecord } from "../types";
import { num, text } from "../work/helpers";

export interface HomeMatch {
  property: WorkRecord;
  applicant: WorkRecord;
  score: number;
  good: string[];
  check: string[];
}

/** Homes a little over budget still show, because rents and budgets are often rounded. */
const STRETCH = 1.05;

/**
 * How well a home fits someone. Null when it plainly does not.
 * It never looks at children, benefits, nationality or anything else the law protects.
 */
export function matchHome(applicant: WorkRecord, property: WorkRecord): HomeMatch | null {
  const wants = applicant.data;
  const home = property.data;
  if (home.listing !== "rent" || !["preparing", "available"].includes(property.status)) return null;
  const isCommercial = home.kind === "commercial";
  if (home.kind === "block" || (isCommercial && wants.kind !== "company")) return null;
  const rent = num(home.monthly_rent);
  const budget = num(wants.budget);
  if (rent > budget * STRETCH) return null;

  const good: string[] = [];
  const check: string[] = [];
  let score = 40;
  if (rent <= budget) {
    score += 20;
    good.push(`${formatMoneyWhole(rent)} a month is within budget`);
  } else check.push(`${formatMoneyWhole(rent - budget)} a month over budget`);

  const needs = num(wants.bedrooms);
  const has = home.kind === "studio" || home.kind === "room" ? 1 : num(home.bedrooms);
  if (needs > 0) {
    if (has > 0 && has < needs) return null;
    if (has === 0) check.push("Number of bedrooms not recorded");
    else {
      score += has === needs ? 15 : 8;
      good.push(`${has} ${has === 1 ? "bedroom" : "bedrooms"}`);
    }
  }
  const places = text(wants.area)
    .toLowerCase()
    .split(/[,;/]| or /)
    .map((place) => place.trim())
    .filter((place) => place.length > 1);
  if (places.length > 0) {
    const where = `${text(home.area)} ${property.title}`.toLowerCase();
    if (places.some((place) => where.includes(place))) {
      score += 15;
      good.push(home.area ? `In ${text(home.area)}` : "In the right area");
    } else check.push(home.area ? `In ${text(home.area)}, not where they asked` : "Area not recorded");
  }
  if (wants.move_by) {
    const free = text(home.available_from);
    if (!free || free <= text(wants.move_by)) {
      score += 10;
      good.push(free ? `Free from ${formatDate(free)}` : "Free now");
    } else if (free <= addDays(text(wants.move_by), 30)) check.push(`Not free until ${formatDate(free)}`);
    else return null;
  }
  if (wants.pets === "yes") {
    if (home.pets_ok === "yes") good.push("Pets are welcome");
    else {
      score -= 10;
      check.push("Ask the landlord about the pet");
    }
  }
  return { property, applicant, score: Math.min(100, Math.max(1, score)), good, check };
}

export const homesFor = (applicant: WorkRecord, records: WorkRecord[]) =>
  records
    .filter((row) => row.module === "properties")
    .flatMap((property) => matchHome(applicant, property) ?? [])
    .sort((a, b) => b.score - a.score);

export const applicantsFor = (property: WorkRecord, records: WorkRecord[]) =>
  records
    .filter((row) => row.module === "applicants" && !["housed", "stopped"].includes(row.status))
    .flatMap((applicant) => matchHome(applicant, property) ?? [])
    .sort((a, b) => b.score - a.score);
