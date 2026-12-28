import type { WorkRecord } from "../types";
import { num } from "../work/helpers";

export interface MoveInStep {
  id: string;
  title: string;
  hint: string;
  done: string | null;
  /** The answer to fill in with today's date. Without one, the step links somewhere else. */
  field?: string;
}

/** The steps from an agreed offer to handing over the keys, in the order the law and common sense need. */
export function moveInSteps(tenancy: WorkRecord, records: WorkRecord[]): MoveInStep[] {
  const values = tenancy.data;
  const isHome = values.kind === "home";
  const read = (field: string) => (values[field] ? String(values[field]) : null);
  const checkIn = records.find(
    (row) =>
      row.module === "inspections" &&
      row.data.kind === "check_in" &&
      row.status === "done" &&
      (row.data.tenancy === tenancy.id || (!row.data.tenancy && row.parent_id === tenancy.parent_id)),
  );
  return [
    {
      id: "references",
      title: "References passed",
      hint: "Income, employer and last landlord.",
      field: "references_passed",
      done: read("references_passed"),
    },
    ...(isHome
      ? [
          {
            id: "right_to_rent",
            title: "Right to rent checked",
            hint: "For every adult, before the tenancy starts.",
            field: "right_to_rent",
            done: read("right_to_rent"),
          },
        ]
      : []),
    {
      id: "terms",
      title: "Written terms agreed",
      hint: "Give them the terms to read before they sign.",
      field: "terms_given",
      done: read("terms_given"),
    },
    {
      id: "money",
      title: "First rent and deposit received",
      hint: isHome ? "Ask only after they sign, and for no more than one month's rent." : "As agreed in the lease.",
      field: "money_received",
      done: read("money_received"),
    },
    ...(isHome && num(values.deposit) > 0
      ? [
          {
            id: "deposit",
            title: "Deposit protected",
            hint: "Within 30 days, and give the tenant the details.",
            field: "deposit_protected",
            done: read("deposit_protected"),
          },
        ]
      : []),
    ...(isHome
      ? [
          {
            id: "papers",
            title: "Safety papers given",
            hint: "Gas, electrical and energy certificates.",
            field: "papers_given",
            done: read("papers_given"),
          },
        ]
      : []),
    {
      id: "inventory",
      title: "Inventory done",
      hint: "Add a check-in inspection for the home, then mark it done.",
      done: checkIn ? String(checkIn.data.date) : null,
    },
    {
      id: "keys",
      title: "Keys handed over",
      hint: "Then move the tenancy to Living there.",
      field: "keys_given",
      done: read("keys_given"),
    },
  ];
}
