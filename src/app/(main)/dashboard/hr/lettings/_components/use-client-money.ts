"use client";

import { feeOn, type PropertyMoney } from "@/lib/hr/lettings/money";
import type { NewRow, WorkRecord, WorkValues } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";

export interface RentIn {
  tenancy: WorkRecord;
  date: string;
  amount: number;
  reference?: string;
  /** The bank line it came from, so the same line is never added twice. */
  bankRef?: string;
}

/** Adds lines to the client money record. Every line for one press is saved together or not at all. */
export function useClientMoney() {
  const { data, insert } = useHr();
  const chargesVat = Boolean(data.billing_profiles[0]?.vat_number);

  const line = (parent: string, title: string, values: WorkValues): NewRow<"industry_records"> => ({
    module: "client_money",
    title: title.slice(0, 200),
    status: "recorded",
    customer_id: null,
    parent_id: parent,
    // Blank answers are left out.
    data: Object.fromEntries(
      Object.entries(values).filter(([, value]) => value !== null && value !== "" && value !== 0),
    ),
  });

  return {
    chargesVat,
    recordRent: async (payments: RentIn[], message: string): Promise<boolean> => {
      const rows = payments.flatMap(({ tenancy, date, amount, reference, bankRef }) => {
        const home = data.industry_records.find((row) => row.id === tenancy.parent_id);
        if (!home) return [];
        // The fee is fixed now, so changing your percentage later never alters old rent.
        const { fee, vat } = feeOn(home, amount, chargesVat);
        return line(home.id, tenancy.title, {
          kind: "rent_in",
          date,
          amount,
          tenancy: tenancy.id,
          fee,
          fee_vat: vat,
          reference: reference ?? "",
          bank_ref: bankRef ?? "",
        });
      });
      return rows.length > 0 && (await insert("industry_records", rows, message)) !== null;
    },
    payBill: async (repair: WorkRecord, date: string, amount: number): Promise<boolean> =>
      repair.parent_id !== null &&
      (await insert(
        "industry_records",
        [line(repair.parent_id, repair.title, { kind: "bill_out", date, amount, repair: repair.id })],
        "Bill recorded as paid",
      )) !== null,
    payLandlord: async (name: string, homes: PropertyMoney[], date: string): Promise<boolean> => {
      const rows = homes.flatMap((home) => {
        const id = home.property.id;
        return [
          ...(home.feeDue > 0
            ? [line(id, "Management fee", { kind: "fee_out", date, amount: home.feeDue, fee_vat: home.feeVatDue })]
            : []),
          ...(home.taxDue > 0
            ? [line(id, "Tax for HMRC", { kind: "tax_out", date, amount: home.taxDue, tax_base: home.taxBase })]
            : []),
          ...(home.toPay > 0 ? [line(id, name, { kind: "landlord_out", date, amount: home.toPay })] : []),
        ];
      });
      return rows.length > 0 && (await insert("industry_records", rows, `${name} marked as paid`)) !== null;
    },
  };
}
