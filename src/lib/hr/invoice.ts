import { addDays, daysBetween, todayKey } from "./format";
import type {
  BillingProfile,
  Customer,
  Invoice,
  InvoiceDraft,
  InvoiceLine,
  InvoiceTotals,
  VatTreatment,
} from "./types";

export const VAT_RATES = [20, 5, 0] as const;
export const CIS_RATES = [0, 20, 30] as const;
export const MAX_LINES = 50;

export const VAT_TREATMENTS: Record<VatTreatment, string> = {
  none: "No VAT (not registered)",
  standard: "Charge VAT",
  reverse_charge: "Construction reverse charge",
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const isEmail = (value: string) => EMAIL.test(value) && value.length <= 254;

/** Accepts "GB 123 4567 89" and returns GB123456789, or null when it is not a UK VAT number. */
export function normaliseVatNumber(value: string): string | null {
  const digits = value
    .replace(/[\s.-]/g, "")
    .toUpperCase()
    .replace(/^GB/, "");
  return /^(\d{9}|\d{12})$/.test(digits) ? `GB${digits}` : null;
}

export function normaliseSortCode(value: string): string | null {
  const digits = value.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}` : null;
}

/** Money is added up in whole pence, because decimal pounds lose pennies in a computer. */
const toPence = (pounds: number) => Math.round(pounds * 100);
const toPounds = (pence: number) => pence / 100;

export function lineNet(line: Pick<InvoiceLine, "quantity" | "unit_price">): number {
  // Quantities have up to three decimal places.
  return toPounds(Math.round((Math.round(line.quantity * 1000) * toPence(line.unit_price)) / 1000));
}

/** Matches the database calculation. The database result is the one that is kept. */
export function calculateInvoice(draft: Pick<InvoiceDraft, "lines" | "vat_treatment" | "cis_rate">): InvoiceTotals {
  let net = 0;
  let labour = 0;
  const netByRate = new Map<number, number>();
  for (const line of draft.lines) {
    const pence = toPence(lineNet(line));
    net += pence;
    if (line.is_labour) labour += pence;
    netByRate.set(line.vat_rate, (netByRate.get(line.vat_rate) ?? 0) + pence);
  }
  let vat = 0;
  for (const [rate, amount] of netByRate) vat += Math.round((amount * rate) / 100);
  const charged = draft.vat_treatment === "standard" ? vat : 0;
  const deduction = Math.round((labour * draft.cis_rate) / 100);
  return {
    net: toPounds(net),
    vat: toPounds(charged),
    reverse_charge_vat: draft.vat_treatment === "reverse_charge" ? toPounds(vat) : 0,
    cis_deduction: toPounds(deduction),
    total: toPounds(net + charged - deduction),
  };
}

export const invoiceBalance = (invoice: Pick<Invoice, "total" | "amount_paid">) =>
  toPounds(toPence(Number(invoice.total)) - toPence(Number(invoice.amount_paid)));

export const isOverdue = (invoice: Pick<Invoice, "status" | "due_date">, today = todayKey()) =>
  invoice.status === "issued" && invoice.due_date < today;

export function describeInvoiceStatus(invoice: Pick<Invoice, "status" | "due_date" | "amount_paid">) {
  if (invoice.status === "void") return { status: "void", label: "Cancelled" };
  if (invoice.status !== "issued") return { status: invoice.status, label: undefined };
  if (isOverdue(invoice)) {
    const days = daysBetween(invoice.due_date, todayKey());
    return { status: "expired", label: `${days} ${days === 1 ? "day" : "days"} overdue` };
  }
  return { status: "issued", label: Number(invoice.amount_paid) > 0 ? "Part paid" : "Awaiting payment" };
}

export const formatInvoiceNumber = (prefix: string, next: number) => `${prefix}${String(next).padStart(4, "0")}`;

/** Explains the first thing stopping a draft from being issued, or returns null when it is ready. */
export function findInvoiceProblem(
  draft: InvoiceDraft,
  profile: BillingProfile | undefined,
  customer: Customer | undefined,
): string | null {
  if (!profile) return "Add your invoice details first.";
  if (!customer) return "Choose a customer.";
  if (draft.lines.length === 0) return "Add at least one line.";
  if (calculateInvoice(draft).net <= 0) return "The invoice total must be more than zero.";
  if (draft.due_date < draft.issue_date) return "The due date is before the invoice date.";
  if (draft.vat_treatment !== "none" && !profile.vat_number) return "Add your VAT number before charging VAT.";
  if (draft.vat_treatment === "reverse_charge" && !customer.vat_number) {
    return "The reverse charge needs the customer's VAT number.";
  }
  return null;
}

export function newInvoiceDraft(profile: BillingProfile | undefined, customerId = ""): InvoiceDraft {
  const today = todayKey();
  return {
    customer_id: customerId,
    issue_date: today,
    supply_date: today,
    due_date: addDays(today, profile?.payment_terms_days ?? 30),
    reference: null,
    notes: null,
    vat_treatment: profile?.vat_number ? "standard" : "none",
    cis_rate: 0,
    lines: [],
  };
}

/** A line while it is being typed. Numbers stay as text so half-finished amounts are not lost. */
export interface EditableLine {
  key: string;
  description: string;
  quantity: string;
  unit_price: string;
  vat_rate: string;
  is_labour: boolean;
}

export function toEditableLine(line?: InvoiceLine): EditableLine {
  return {
    key: crypto.randomUUID(),
    description: line?.description ?? "",
    quantity: String(line?.quantity ?? 1),
    unit_price: line ? line.unit_price.toFixed(2) : "",
    vat_rate: String(line?.vat_rate ?? 20),
    is_labour: line?.is_labour ?? true,
  };
}

/** Turns typed text into a valid line, or explains what is wrong with it. */
export function parseLine(line: EditableLine): InvoiceLine | string {
  const description = line.description.trim();
  const quantity = line.quantity.trim();
  const price = line.unit_price.trim().replace(/^£/, "").replaceAll(",", "");
  if (!description) return "Describe the work or item.";
  if (description.length > 300) return "Keep the description under 300 characters.";
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(quantity) || Number(quantity) <= 0 || Number(quantity) > 100_000) {
    return "Enter a quantity above zero, with up to 3 decimal places.";
  }
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(price) || Number(price) > 1_000_000) {
    return "Enter a price in pounds, such as 45.50.";
  }
  return {
    description,
    quantity: Number(quantity),
    unit_price: Number(price),
    vat_rate: Number(line.vat_rate),
    is_labour: line.is_labour,
  };
}
