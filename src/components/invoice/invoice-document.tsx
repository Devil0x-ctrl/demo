import { formatDate, formatMoney } from "@/lib/hr/format";
import { invoiceBalance, lineNet } from "@/lib/hr/invoice";
import { isLogo } from "@/lib/hr/logo";
import type { PublicInvoice } from "@/lib/hr/types";

function Address({ text }: Readonly<{ text: string }>) {
  return <p className="whitespace-pre-line">{text}</p>;
}

function TotalRow({ label, value, strong }: Readonly<{ label: string; value: string; strong?: boolean }>) {
  return (
    <div
      className={
        strong ? "flex justify-between gap-6 border-t border-black pt-2 font-semibold" : "flex justify-between gap-6"
      }
    >
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}

interface InvoiceDocumentProps {
  invoice: PublicInvoice;
  /** The company's logo as it is today. */
  logo?: string | null;
}

/** The invoice itself, used in the app, on the customer's link and on paper. Always black on white. */
export function InvoiceDocument({ invoice, logo }: Readonly<InvoiceDocumentProps>) {
  const { seller, buyer } = invoice;
  const showVat = invoice.vat_treatment !== "none";
  const showLabour = invoice.cis_rate > 0;
  const paid = Number(invoice.amount_paid);

  return (
    <article className="flex min-w-0 flex-col gap-8 rounded-lg bg-white p-6 text-sm text-black sm:p-10 print:p-0">
      <header className="flex flex-wrap justify-between gap-6">
        <div className="flex flex-col gap-1">
          {logo && isLogo(logo) && (
            // biome-ignore lint/performance/noImgElement: a small picture sent inside the page, so it also prints
            <img
              src={logo}
              alt={`${seller?.business_name ?? "Company"} logo`}
              className="mb-3 max-h-20 max-w-60 self-start object-contain"
            />
          )}
          <p className="text-lg font-semibold">{seller?.business_name ?? "Your business name"}</p>
          {seller && <Address text={seller.address} />}
          {seller && <p>{[seller.email, seller.phone].filter(Boolean).join(" · ")}</p>}
          {seller?.company_number && <p>Company number {seller.company_number}</p>}
          {seller?.vat_number && <p>VAT number {seller.vat_number}</p>}
        </div>
        <div className="flex flex-col gap-1 sm:text-right">
          <h2 className="text-2xl font-semibold">{showVat ? "VAT invoice" : "Invoice"}</h2>
          <p className="font-medium">{invoice.number ?? "Draft"}</p>
          {invoice.status === "void" && <p className="font-semibold">CANCELLED</p>}
          {invoice.status === "paid" && <p className="font-semibold">PAID</p>}
        </div>
      </header>

      <section className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold">Bill to</h3>
          <p>{buyer?.name ?? "Customer"}</p>
          {buyer?.contact_name && <p>{buyer.contact_name}</p>}
          {buyer && <Address text={buyer.address} />}
          {buyer?.vat_number && <p>VAT number {buyer.vat_number}</p>}
        </div>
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
      </section>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-black">
              <th className="py-2 pr-3 font-semibold">Description</th>
              <th className="px-3 py-2 text-right font-semibold">Quantity</th>
              <th className="px-3 py-2 text-right font-semibold">Price</th>
              {showVat && <th className="px-3 py-2 text-right font-semibold">VAT</th>}
              <th className="py-2 pl-3 text-right font-semibold">Net</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((line, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: invoice lines are fixed and have no other identity
              <tr key={index} className="border-b border-neutral-300 align-top">
                <td className="py-2 pr-3 break-words">
                  {line.description}
                  {showLabour && (
                    <span className="block text-neutral-600">{line.is_labour ? "Labour" : "Materials"}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{line.quantity}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatMoney(line.unit_price)}</td>
                {showVat && <td className="px-3 py-2 text-right tabular-nums">{line.vat_rate}%</td>}
                <td className="py-2 pl-3 text-right tabular-nums">{formatMoney(lineNet(line))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <section className="flex flex-col gap-1">
          {seller?.sort_code && seller.account_number && invoice.status === "issued" && (
            <>
              <h3 className="font-semibold">Pay by bank transfer</h3>
              {seller.bank_account_name && <p>{seller.bank_account_name}</p>}
              <p>Sort code {seller.sort_code}</p>
              <p>Account number {seller.account_number}</p>
              {invoice.number && <p>Reference {invoice.number}</p>}
            </>
          )}
        </section>
        <dl className="flex flex-col gap-1">
          <TotalRow label="Net" value={formatMoney(Number(invoice.net))} />
          {showVat && <TotalRow label="VAT" value={formatMoney(Number(invoice.vat))} />}
          {showLabour && (
            <TotalRow
              label={`CIS deduction (${invoice.cis_rate}% of labour)`}
              value={`−${formatMoney(Number(invoice.cis_deduction))}`}
            />
          )}
          {paid > 0 && <TotalRow label="Paid" value={`−${formatMoney(paid)}`} />}
          <TotalRow
            strong
            label="Amount due"
            value={formatMoney(invoice.status === "void" ? 0 : invoiceBalance(invoice))}
          />
        </dl>
      </div>

      {invoice.vat_treatment === "reverse_charge" && (
        <p className="border border-black p-3 font-medium">
          Reverse charge: customer to account to HMRC for the VAT of {formatMoney(Number(invoice.reverse_charge_vat))}.
        </p>
      )}
      {invoice.notes && <p className="whitespace-pre-line break-words">{invoice.notes}</p>}
      {seller?.footer_note && <p className="text-neutral-600">{seller.footer_note}</p>}
    </article>
  );
}
