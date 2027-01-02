import { cn } from "cn";

import { formatDate, formatMoney } from "@/lib/hr/format";
import { invoiceBalance, lineNet } from "@/lib/hr/invoice";
import { isLogo } from "@/lib/hr/logo";
import type { PublicInvoice } from "@/lib/hr/types";

export interface DesignProps {
  invoice: PublicInvoice;
  logo?: string | null;
}

export const sellerName = ({ seller }: PublicInvoice) => seller?.business_name ?? "Your business name";
export const documentTitle = (invoice: PublicInvoice) => (invoice.vat_treatment === "none" ? "Invoice" : "VAT invoice");
export const amountDue = (invoice: PublicInvoice) => (invoice.status === "void" ? 0 : invoiceBalance(invoice));
export const oneLine = (address: string) =>
  address
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");

export function Logo({ invoice, logo, className }: Readonly<DesignProps & { className?: string }>) {
  if (!logo || !isLogo(logo)) return null;
  return (
    // biome-ignore lint/performance/noImgElement: a small picture sent inside the page, so it also prints
    <img
      src={logo}
      alt={`${invoice.seller?.business_name ?? "Company"} logo`}
      className={cn("max-h-20 max-w-60 object-contain", className)}
    />
  );
}

export function Stamp({ invoice, className }: Readonly<{ invoice: PublicInvoice; className?: string }>) {
  const word = { void: "CANCELLED", paid: "PAID", draft: null, issued: null }[invoice.status];
  return word && <p className={cn("font-semibold", className)}>{word}</p>;
}

/** Who sent it. UK law asks for the name, address and any VAT number. */
export function SellerDetails({ invoice, isNarrow }: Readonly<{ invoice: PublicInvoice; isNarrow?: boolean }>) {
  const { seller } = invoice;
  if (!seller) return null;
  return (
    <>
      <p className="whitespace-pre-line">{seller.address}</p>
      {isNarrow ? (
        <>
          <p className="wrap-anywhere">{seller.email}</p>
          {seller.phone && <p>{seller.phone}</p>}
        </>
      ) : (
        <p className="break-words">{[seller.email, seller.phone].filter(Boolean).join(" · ")}</p>
      )}
      {seller.company_number && <p>Company number {seller.company_number}</p>}
      {seller.vat_number && <p>VAT number {seller.vat_number}</p>}
    </>
  );
}

export function Buyer({ invoice, heading }: Readonly<{ invoice: PublicInvoice; heading?: string }>) {
  const { buyer } = invoice;
  return (
    <div className="flex min-w-0 flex-col gap-1 break-words">
      <h3 className={cn("font-semibold", heading)}>Bill to</h3>
      <p>{buyer?.name ?? "Customer"}</p>
      {buyer?.contact_name && <p>{buyer.contact_name}</p>}
      {buyer && <p className="whitespace-pre-line">{buyer.address}</p>}
      {buyer?.vat_number && <p>VAT number {buyer.vat_number}</p>}
    </div>
  );
}

export function Dates({ invoice }: Readonly<{ invoice: PublicInvoice }>) {
  return (
    <dl className="grid grid-cols-2 content-start gap-x-4 gap-y-1">
      <dt>Invoice date</dt>
      <dd className="text-right">{formatDate(invoice.issue_date)}</dd>
      <dt>Supply date</dt>
      <dd className="text-right">{formatDate(invoice.supply_date)}</dd>
      <dt className="font-semibold">Due date</dt>
      <dd className="text-right font-semibold">{formatDate(invoice.due_date)}</dd>
      {invoice.reference && (
        <>
          <dt>Your reference</dt>
          <dd className="text-right break-words">{invoice.reference}</dd>
        </>
      )}
    </dl>
  );
}

export function Lines({
  invoice,
  head = "border-b border-black",
}: Readonly<{ invoice: PublicInvoice; head?: string }>) {
  const showVat = invoice.vat_treatment !== "none";
  const showLabour = invoice.cis_rate > 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className={head}>
            <th className="py-2 pr-3 font-semibold first:pl-(--edge)">Description</th>
            <th className="px-3 py-2 text-right font-semibold">Quantity</th>
            <th className="px-3 py-2 text-right font-semibold">Price</th>
            {showVat && <th className="px-3 py-2 text-right font-semibold">VAT</th>}
            <th className="py-2 pr-(--edge) pl-3 text-right font-semibold">Net</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: invoice lines are fixed and have no other identity
            <tr key={index} className="break-inside-avoid border-b border-neutral-300 align-top">
              <td className="py-2 pr-3 pl-(--edge) break-words">
                {line.description}
                {showLabour && (
                  <span className="block text-neutral-600">{line.is_labour ? "Labour" : "Materials"}</span>
                )}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{line.quantity}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(line.unit_price)}</td>
              {showVat && <td className="px-3 py-2 text-right tabular-nums">{line.vat_rate}%</td>}
              <td className="py-2 pr-(--edge) pl-3 text-right tabular-nums">{formatMoney(lineNet(line))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** How to pay, only while there is something to pay. */
export function PayDetails({ invoice, heading }: Readonly<{ invoice: PublicInvoice; heading?: string }>) {
  const { seller } = invoice;
  if (!seller?.sort_code || !seller.account_number || invoice.status !== "issued") return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className={cn("font-semibold", heading)}>Pay by bank transfer</h3>
      {seller.bank_account_name && <p>{seller.bank_account_name}</p>}
      <p>Sort code {seller.sort_code}</p>
      <p>Account number {seller.account_number}</p>
      {invoice.number && <p>Reference {invoice.number}</p>}
    </div>
  );
}

function TotalRow({ label, value, className }: Readonly<{ label: string; value: string; className?: string }>) {
  return (
    <div className={cn("flex justify-between gap-6", className)}>
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}

export function Totals({
  invoice,
  due = "border-t border-black pt-2 font-semibold",
  splitLabour,
}: Readonly<{ invoice: PublicInvoice; due?: string; splitLabour?: boolean }>) {
  const showLabour = invoice.cis_rate > 0;
  const paid = Number(invoice.amount_paid);
  const netOf = (isLabour: boolean) =>
    formatMoney(invoice.lines.reduce((sum, line) => sum + (line.is_labour === isLabour ? lineNet(line) : 0), 0));
  return (
    <dl className="flex break-inside-avoid flex-col gap-1">
      {splitLabour && showLabour && (
        <>
          <TotalRow label="Labour" value={netOf(true)} />
          <TotalRow label="Materials" value={netOf(false)} />
        </>
      )}
      <TotalRow label="Net" value={formatMoney(Number(invoice.net))} />
      {invoice.vat_treatment !== "none" && <TotalRow label="VAT" value={formatMoney(Number(invoice.vat))} />}
      {showLabour && (
        <TotalRow
          label={`CIS deduction (${invoice.cis_rate}% of labour)`}
          value={`−${formatMoney(Number(invoice.cis_deduction))}`}
        />
      )}
      {paid > 0 && <TotalRow label="Paid" value={`−${formatMoney(paid)}`} />}
      <TotalRow className={due} label="Amount due" value={formatMoney(amountDue(invoice))} />
    </dl>
  );
}

/** The wording HMRC asks for, the seller's note and their message. */
export function SmallPrint({ invoice }: Readonly<{ invoice: PublicInvoice }>) {
  return (
    <>
      {invoice.vat_treatment === "reverse_charge" && (
        <p className="border border-black p-3 font-medium">
          Reverse charge: customer to account to HMRC for the VAT of {formatMoney(Number(invoice.reverse_charge_vat))}.
        </p>
      )}
      {invoice.notes && <p className="break-words whitespace-pre-line">{invoice.notes}</p>}
      {invoice.seller?.footer_note && <p className="text-neutral-600">{invoice.seller.footer_note}</p>}
    </>
  );
}
