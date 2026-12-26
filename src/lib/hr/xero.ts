import type { HrData, Invoice, InvoiceLine } from "./types";

const day = (key: string) => key.split("-").reverse().join("/");

function taxType(invoice: Invoice, line: InvoiceLine): string {
  if (invoice.vat_treatment === "none") return "No VAT";
  if (invoice.vat_treatment === "reverse_charge" && line.vat_rate > 0) {
    return `Domestic Reverse Charge @ ${line.vat_rate}% (VAT on Income)`;
  }
  return line.vat_rate === 0 ? "Zero Rated Income" : `${line.vat_rate}% (VAT on Income)`;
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
        // The usual code for sales in Xero.
        "200",
        taxType(invoice, line),
        "GBP",
      ]);
    }),
  ];
}
