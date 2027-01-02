import { type ClearanceRow, type ClearanceState, contractorClearance, getClearance } from "./clearance";
import { formatDate, todayKey } from "./format";
import type { HrData, WorkRecord } from "./types";
import { checksFor, findModule, text } from "./work";

/** "papers": the right-to-work check is fine, but something else is missing. Only "cleared" means nothing is. */
export type ReadyState = ClearanceState | "papers";

export interface ReadyRow extends Omit<ClearanceRow, "state"> {
  state: ReadyState;
  /** Set when someone let them start before everything was in place. */
  startedAnyway: string | null;
}

const ORDER: ReadyState[] = ["stop", "review", "ending", "papers", "cleared"];

/** A contractor's missing contract, or a card they need and do not have. */
function contractorPapers({ data }: WorkRecord, today: string): string[] {
  const papers: string[] = [];
  const cardEnds = text(data.card_expires);
  if (text(data.contract_signed) !== "yes") papers.push("No signed contract");
  if (text(data.card_needed) === "yes") {
    if (!cardEnds) papers.push("Skills card not recorded");
    else if (cardEnds < today) papers.push(`Skills card ran out on ${formatDate(cardEnds)}`);
  }
  return papers;
}

/** Contract, documents that have run out, and training or certificates that are overdue. */
function employeePapers(data: HrData, id: string, today: string): string[] {
  const documents = data.employee_documents.filter((row) => row.employee_id === id);
  const papers: string[] = [];
  if (!documents.some((row) => row.category === "Contract")) papers.push("No contract on record");
  for (const row of documents) {
    if (!row.expires_on || row.expires_on >= today) continue;
    const ends = row.expires_on;
    const title = row.title.trim().toLowerCase();
    const isReplaced = documents.some(
      (other) =>
        other.id !== row.id &&
        other.title.trim().toLowerCase() === title &&
        (other.expires_on ? other.expires_on > ends : other.created_at > row.created_at),
    );
    if (!isReplaced) papers.push(`${row.title.trim()} ran out on ${formatDate(ends)}`);
  }
  for (const moduleId of ["training", "skills"]) {
    const module = findModule(moduleId);
    if (!module) continue;
    for (const record of data.people_records) {
      if (record.module !== moduleId || record.employee_id !== id) continue;
      const late = checksFor(module, record, data, today).find((check) => check.level === "urgent");
      if (late) papers.push(`${record.title.trim()}: ${late.title.toLowerCase()}`);
    }
  }
  return papers;
}

/** Why a contractor should not start yet. Empty when everything recorded is in place. */
export function startGaps(record: WorkRecord, today = todayKey()): string[] {
  const { state, reasons } = contractorClearance(record.data, today);
  const isUnchecked = state === "stop" || text(record.data.work_check) !== "yes";
  return [...(isUnchecked ? reasons : []), ...contractorPapers(record, today)];
}

/** What was written when someone was allowed to start with gaps. */
export function startedAnyway({ data }: WorkRecord): string | null {
  const reason = text(data.start_reason);
  if (!reason) return null;
  return `Started anyway on ${formatDate(text(data.start_reason_on) || null)}, agreed by ${text(data.start_reason_by) || "someone in HR"}: ${reason}`;
}

/** Everyone who works for the company now or soon, with the people who should not start at the top. */
export function getReadiness(data: HrData, today = todayKey()): ReadyRow[] {
  const contractors = new Map(
    data.people_records.filter((row) => row.module === "contractors").map((row) => [row.id, row]),
  );
  return getClearance(data, today)
    .map((row): ReadyRow => {
      const record = contractors.get(row.id);
      const papers = record ? contractorPapers(record, today) : employeePapers(data, row.id, today);
      const isWorking = record ? record.status === "working" : Boolean(row.starts && row.starts <= today);
      const reasons = [...row.reasons, ...papers];
      if (row.state === "stop" && isWorking) reasons.unshift("Already working");
      return {
        ...row,
        state: row.state === "cleared" && papers.length > 0 ? "papers" : row.state,
        reasons,
        // A missing contract is fixed on another page than a missing check.
        href: !record && row.state === "cleared" && papers.length > 0 ? "/dashboard/hr/documents" : row.href,
        startedAnyway: record ? startedAnyway(record) : null,
      };
    })
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name));
}
