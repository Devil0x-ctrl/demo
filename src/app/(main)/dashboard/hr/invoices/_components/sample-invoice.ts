import { addDays, todayKey } from "@/lib/hr/format";
import { calculateInvoice } from "@/lib/hr/invoice";
import type { BillingProfile, InvoiceLine, PublicInvoice } from "@/lib/hr/types";

type Sample = [description: string, quantity: number, price: number, isLabour?: boolean];

const LINES: Record<string, Sample[]> = {
  construction: [
    ["Site labour, 5 days", 5, 240, true],
    ["Timber and fixings", 1, 318.4],
  ],
  lettings: [
    ["Management fee, 14 Mill Lane", 1, 145],
    ["Gas safety check", 1, 85],
  ],
  hr_services: [
    ["Monthly HR support", 1, 650],
    ["Extra adviser hours", 3, 75],
  ],
  charity: [
    ["Community workshop", 2, 180],
    ["Hall hire", 1, 95],
  ],
  education: [
    ["First aid course, 6 places", 6, 65],
    ["Course books", 6, 12],
  ],
  healthcare: [
    ["Registered nurse, 8 hours", 8, 32],
    ["Travel", 1, 18],
  ],
  legal_services: [
    ["Advice on lease", 3, 210],
    ["Search fees", 1, 96],
  ],
  business_consulting: [
    ["Consulting, 4 days", 4, 550],
    ["Workshop", 1, 400],
  ],
};
const ANY: Sample[] = [
  ["Call-out and repair", 1, 120, true],
  ["Parts", 2, 34.5],
];

/** A made-up invoice for this kind of business, with the company's own details, to try designs on. */
export function sampleInvoice(profile: BillingProfile, industry: string | null): PublicInvoice {
  const today = todayKey();
  const vat_treatment = profile.vat_number ? "standard" : "none";
  const cis_rate = industry === "construction" ? 20 : 0;
  const lines = (LINES[industry ?? ""] ?? ANY).map(
    ([description, quantity, unit_price, isLabour]): InvoiceLine => ({
      description,
      quantity,
      unit_price,
      vat_rate: 20,
      is_labour: Boolean(isLabour),
    }),
  );
  return {
    ...calculateInvoice({ lines, vat_treatment, cis_rate }),
    lines,
    vat_treatment,
    cis_rate,
    number: "INV-0000",
    status: "issued",
    issue_date: today,
    supply_date: today,
    due_date: addDays(today, profile.payment_terms_days),
    reference: null,
    notes: null,
    amount_paid: 0,
    seller: profile,
    buyer: {
      name: "Sample Customer Ltd",
      contact_name: null,
      email: null,
      address: "1 Example Road\nLeeds\nLS1 1AA",
      vat_number: null,
    },
  };
}
