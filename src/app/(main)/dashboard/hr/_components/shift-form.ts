import { addDays, formatTime, toDateKey, ukTimestamp } from "@/lib/hr/format";
import { tailoringFor } from "@/lib/hr/tailoring";
import type { HrData, NewRow, Shift } from "@/lib/hr/types";

import type { FieldDefinition, FormValues, Option } from "./record-dialog";

export const shiftFields = (people: Option[], industry: string | null): FieldDefinition[] => [
  { name: "employee_id", label: "Employee", type: "select", required: true, options: people },
  { name: "date", label: "Date", type: "date", required: true },
  { name: "start", label: "Start", type: "time", required: true },
  { name: "end", label: "Finish", type: "time", required: true, help: "An earlier time means the next day." },
  { name: "unpaid_break_minutes", label: "Unpaid break (minutes)", type: "number", min: 0, max: 720, required: true },
  { name: "role_title", label: "Role on shift", suggestions: tailoringFor(industry).jobTitles },
  { name: "location", label: "Location", wide: true, suggestions: tailoringFor(industry).places },
];

export const shiftInitial = (shift: Shift) => ({
  employee_id: shift.employee_id,
  date: toDateKey(new Date(shift.starts_at)),
  start: formatTime(shift.starts_at),
  end: formatTime(shift.ends_at),
  unpaid_break_minutes: shift.unpaid_break_minutes,
  role_title: shift.role_title,
  location: shift.location,
});

export function toShift(values: FormValues): Omit<NewRow<"shifts">, "status"> {
  const endDate = values.end <= values.start ? addDays(values.date, 1) : values.date;
  return {
    employee_id: values.employee_id,
    starts_at: ukTimestamp(values.date, values.start),
    ends_at: ukTimestamp(endDate, values.end),
    unpaid_break_minutes: Number(values.unpaid_break_minutes),
    role_title: values.role_title || null,
    location: values.location || null,
  };
}

/** Explains why a shift cannot be planned, or returns null when it is fine. */
export function shiftConflict(data: HrData, values: FormValues, ignoreId?: string): string | null {
  const next = toShift(values);
  const clash = data.shifts.some(
    (shift) =>
      shift.id !== ignoreId &&
      shift.employee_id === next.employee_id &&
      shift.status !== "cancelled" &&
      Date.parse(shift.starts_at) < Date.parse(next.ends_at) &&
      Date.parse(shift.ends_at) > Date.parse(next.starts_at),
  );
  if (clash) return "This person already has a shift at that time.";
  const onLeave = data.leave_requests.some(
    (request) =>
      request.employee_id === next.employee_id &&
      request.status === "approved" &&
      request.starts_on <= values.date &&
      request.ends_on >= values.date,
  );
  return onLeave ? "This person has approved leave that day." : null;
}
