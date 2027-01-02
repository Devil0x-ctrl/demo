import type { HrData, Invoice, InvoiceLine } from "./types";

const day = (key: string) => key.split("-").reverse().join("/");

function taxType(invoice: Invoice, line: InvoiceLine): string {
  if (invoice.vat_treatment === "none") return "No VAT";
  if (invoice.vat_treatment === "reverse_charge" && line.vat_rate > 0) {
    return `Domestic Reverse Charge @ ${line.vat_rate}% (VAT on Income)`;
  }
  return line.vat_rate === 0 ? "Zero Rated Income" : `${line.vat_rate}% (VAT on Income)`;
}

/**
 * Xero makes this account when CIS is switched on, and takes the deduction off anything in it.
 * https://support.approvalmax.com/en/articles/414441-how-can-i-use-cis-with-approvalmax, read on 2 January 2027.
 */
const CIS_LABOUR_ACCOUNT = "210";
const SALES_ACCOUNT = "200";

/** CIS taken off each invoice, grouped the way an accountant claims it: by tax month, which ends on the 5th. */
export function toCisRows(data: HrData): (string | number | null)[][] {
  const rows = data.invoices
    .filter((invoice) => ["issued", "paid"].includes(invoice.status) && Number(invoice.cis_deduction) > 0)
    .sort((a, b) => a.issue_date.localeCompare(b.issue_date));
  return [
    [
      "Tax month ending, if paid on the invoice date",
      "Invoice date",
      "Invoice",
      "Customer (contractor)",
      "Labour before VAT",
      "Materials and other before VAT",
      "CIS rate %",
      "CIS taken off",
      "VAT charged",
      "Customer pays",
      "Paid so far",
    ],
    ...rows.map((invoice) => {
      const customer = data.customers.find((row) => row.id === invoice.customer_id);
      const labour = invoice.lines
        .filter((line) => line.is_labour)
        .reduce((sum, line) => sum + Math.round(Number(line.quantity) * Number(line.unit_price) * 100), 0);
      return [
        day(taxMonthEnd(invoice.issue_date)),
        day(invoice.issue_date),
        invoice.number,
        invoice.buyer?.name ?? customer?.name ?? "",
        labour / 100,
        Math.round(Number(invoice.net) * 100 - labour) / 100,
        Number(invoice.cis_rate),
        Number(invoice.cis_deduction),
        Number(invoice.vat),
        Number(invoice.total),
        Number(invoice.amount_paid),
      ];
    }),
  ];
}

/** CIS months run from the 6th to the 5th. */
export function taxMonthEnd(date: string): string {
  const [year, month, dayOfMonth] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + (dayOfMonth > 5 ? 1 : 0), 5)).toISOString().slice(0, 10);
}

/** Laid out like Xero's own sales invoice file: one row for each line, before VAT. */
export function toXeroRows(data: HrData): (string | number | null)[][] {
  const issued = data.invoices.filter((invoice) => ["issued", "paid"].includes(invoice.status));
  return [
    [
      "*ContactName",
      "EmailAddress",
      "*InvoiceNumber",
      "Reference",
      "*InvoiceDate",
      "*DueDate",
      "*Description",
      "*Quantity",
      "*UnitAmount",
      "*AccountCode",
      "*TaxType",
      "Currency",
    ],
    ...issued.flatMap((invoice) => {
      const customer = data.customers.find((row) => row.id === invoice.customer_id);
      return invoice.lines.map((line) => [
        invoice.buyer?.name ?? customer?.name ?? "",
        invoice.buyer?.email ?? customer?.email ?? "",
        invoice.number,
        invoice.reference,
        day(invoice.issue_date),
        day(invoice.due_date),
        line.description,
        Number(line.quantity),
        Number(line.unit_price),
        Number(invoice.cis_rate) > 0 && line.is_labour ? CIS_LABOUR_ACCOUNT : SALES_ACCOUNT,
        taxType(invoice, line),
        "GBP",
      ]);
    }),
  ];
}
