import type { IndustryRecord } from "../types";
import { num } from "../work/helpers";
import type { DonationInput } from "./read";

export interface ImportResult {
  added: number;
  updated: number;
  repeated: number;
  refused: number;
}

export const NO_RESULT: ImportResult = { added: 0, updated: 0, repeated: 0, refused: 0 };

export const addResults = (first: ImportResult, second: ImportResult): ImportResult => ({
  added: first.added + second.added,
  updated: first.updated + second.updated,
  repeated: first.repeated + second.repeated,
  refused: first.refused + second.refused,
});

/** The sample workspace follows the rules the database applies in `store_donations`. */
export function mergeDonations(
  records: IndustryRecord[],
  donations: DonationInput[],
  newId: () => string,
): { records: IndustryRecord[]; result: ImportResult } {
  const next = [...records];
  const result = { ...NO_RESULT };
  for (const donation of donations) {
    const find = (matches: (row: IndustryRecord) => boolean) =>
      next.findIndex((row) => row.module === "donations" && matches(row));
    let index = find((row) => row.external_ref === donation.external_ref);
    if (index < 0 && donation.payment_ref) index = find((row) => row.payment_ref === donation.payment_ref);
    const existing = next[index];
    if (!existing) {
      next.unshift({ ...donation, id: newId(), module: "donations", customer_id: null, parent_id: null });
      result.added += 1;
      continue;
    }
    if (
      existing.external_ref !== donation.external_ref &&
      existing.data.platform === "stripe" &&
      donation.data.platform !== "stripe" &&
      existing.status === "received"
    ) {
      next[index] = {
        ...existing,
        title: donation.title,
        status: donation.status,
        external_ref: donation.external_ref,
        data: { ...existing.data, ...donation.data },
      };
      result.updated += 1;
      continue;
    }
    const returned = num(donation.data.refunded_amount);
    const isNewRefund = donation.status === "refunded" && existing.status !== "refunded";
    if (returned > num(existing.data.refunded_amount) || isNewRefund) {
      next[index] = {
        ...existing,
        status: donation.status === "refunded" ? "refunded" : existing.status,
        data: {
          ...existing.data,
          amount: donation.data.amount,
          refunded_amount: returned,
          ...(existing.status === "claimed" ? { overclaimed: "yes" } : {}),
        },
      };
      result.updated += 1;
    } else result.repeated += 1;
  }
  return { records: next, result };
}
