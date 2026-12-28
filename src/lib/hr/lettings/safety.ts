import { daysBetween } from "../format";
import type { WorkRecord, WorkValues } from "../types";
import { addMonths, nextPlanned, num, text } from "../work";

export type SafetyState = "ok" | "soon" | "late" | "missing" | "none";

export interface SafetyCell {
  id: string;
  state: SafetyState;
  due: string | null;
  /** The planned job behind it, when there is one. */
  job?: WorkRecord;
}

const isHome = (values: WorkValues) => !["commercial", "block"].includes(text(values.kind));

export const SAFETY_COLUMNS = [
  { id: "gas", label: "Gas" },
  { id: "eicr", label: "Electrics" },
  { id: "epc", label: "Energy" },
  { id: "alarms", label: "Alarms" },
  { id: "fire_risk", label: "Fire risk" },
  { id: "legionella", label: "Legionella" },
  { id: "licence", label: "Licence" },
  { id: "visit", label: "Visit" },
] as const;

/** The answer on the property that holds each date, and how many months it lasts. */
const ON_PROPERTY: Record<string, { field: string; months: number }> = {
  gas: { field: "gas_checked", months: 12 },
  eicr: { field: "electrical_checked", months: 60 },
  epc: { field: "epc_date", months: 120 },
};

export const propertyDateField = (kind: string) => ON_PROPERTY[kind]?.field;

const isNeeded = (id: string, values: WorkValues) => {
  if (id === "gas") return isHome(values) && values.has_gas === "yes";
  if (id === "eicr") return isHome(values);
  if (id === "epc") return values.kind !== "block" && text(values.epc_rating) !== "exempt";
  if (id === "alarms") return isHome(values);
  if (id === "fire_risk") return values.kind === "block" || values.kind === "hmo";
  return false;
};

export function safetyRow(property: WorkRecord, records: WorkRecord[], today: string): SafetyCell[] {
  const values = property.data;
  const linked = records.filter((row) => row.parent_id === property.id);
  const state = (due: string): SafetyState => {
    const days = daysBetween(today, due);
    if (days < 0) return "late";
    return days <= 30 ? "soon" : "ok";
  };
  return SAFETY_COLUMNS.map(({ id }): SafetyCell => {
    if (id === "licence") {
      const due = text(values.licence_expires);
      return due ? { id, state: state(due), due } : { id, state: "none", due: null };
    }
    if (id === "visit") {
      const due = linked
        .filter((row) => row.module === "inspections" && row.status !== "cancelled")
        .map((row) => (row.status === "booked" ? text(row.data.date) : text(row.data.next_due)))
        .filter(Boolean)
        .sort()
        .at(-1);
      return due ? { id, state: state(due), due } : { id, state: "none", due: null };
    }
    const job = linked.find((row) => row.module === "planned_work" && row.status === "active" && row.data.kind === id);
    const own = ON_PROPERTY[id];
    // The same check can be written in both places. The later date is the true one.
    const dates = [
      job ? nextPlanned(job.data) : null,
      own && values[own.field] ? addMonths(text(values[own.field]), num(own.months)) : null,
    ].filter((due): due is string => Boolean(due));
    const due = dates.sort().at(-1) ?? null;
    if (due) return { id, state: state(due), due, job };
    return { id, state: job || isNeeded(id, values) ? "missing" : "none", due: null, job };
  });
}

/** Homes you let or manage, and blocks you look after. */
export const safetyProperties = (records: WorkRecord[]) =>
  records.filter((row) => row.module === "properties" && row.data.listing === "rent" && row.status !== "off_market");
