import { formatDate, formatMoney } from "@/lib/hr/format";
import { lineNet } from "@/lib/hr/invoice";
import type { PublicProposal } from "@/lib/hr/types";

function List({ title, items }: Readonly<{ title: string; items: string[] }>) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {items.map((item, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the list is fixed text and lines can repeat
          <li key={index} className="break-words">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

function TotalRow({ label, value }: Readonly<{ label: string; value: number }>) {
  return (
    <div className="flex justify-between gap-6 last:border-t last:border-black last:pt-2 last:font-semibold">
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{formatMoney(Number(value))}</dd>
    </div>
  );
}

/** The proposal itself, used in the app, on the customer's link and on paper. Always black on white. */
export function ProposalDocument({ proposal }: Readonly<{ proposal: PublicProposal }>) {
  const { seller, buyer } = proposal;
  const showVat = proposal.vat_treatment !== "none";

  return (
    <article className="flex min-w-0 flex-col gap-8 rounded-lg bg-white p-6 text-sm text-black sm:p-10 print:p-0">
      <header className="flex flex-wrap justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-lg font-semibold">{seller?.business_name ?? "Your business name"}</p>
          {seller && <p className="whitespace-pre-line">{seller.address}</p>}
          {seller && <p className="break-words">{[seller.email, seller.phone].filter(Boolean).join(" · ")}</p>}
          {seller?.company_number && <p>Company number {seller.company_number}</p>}
        </div>
        <dl className="grid grid-cols-2 content-start gap-x-4 gap-y-1">
          <dt>Proposal</dt>
          <dd className="text-right font-medium">{proposal.number ?? "Draft"}</dd>
          {proposal.sent_at && (
            <>
              <dt>Date</dt>
              <dd className="text-right">{formatDate(proposal.sent_at)}</dd>
            </>
          )}
          <dt>Valid until</dt>
          <dd className="text-right">{formatDate(proposal.valid_until)}</dd>
        </dl>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold break-words">{proposal.title || "Untitled proposal"}</h2>
        <p>
          Prepared for {buyer?.name ?? "your customer"}
          {buyer?.contact_name && buyer.contact_name !== buyer.name && `, ${buyer.contact_name}`}
        </p>
        {proposal.introduction && <p className="break-words whitespace-pre-line">{proposal.introduction}</p>}
      </section>

      <List title="What is included" items={proposal.scope} />
      <List title="What is not included" items={proposal.exclusions} />

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Price</h3>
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
              {proposal.lines.map((line, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: price lines are fixed and have no other identity
                <tr key={index} className="border-b border-neutral-300 align-top">
                  <td className="py-2 pr-3 break-words">{line.description}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{line.quantity}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatMoney(line.unit_price)}</td>
                  {showVat && <td className="px-3 py-2 text-right tabular-nums">{line.vat_rate}%</td>}
                  <td className="py-2 pl-3 text-right tabular-nums">{formatMoney(lineNet(line))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="flex w-full flex-col gap-1 self-end sm:w-64">
          <TotalRow label="Net" value={proposal.net} />
          {showVat && <TotalRow label="VAT" value={proposal.vat} />}
          <TotalRow label="Total" value={proposal.total} />
        </dl>
        {proposal.vat_treatment === "reverse_charge" && (
          <p>The VAT reverse charge applies, so you account to HMRC for the VAT on this work.</p>
        )}
      </section>

      {proposal.terms && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">Terms</h3>
          <p className="break-words whitespace-pre-line">{proposal.terms}</p>
        </section>
      )}
      {proposal.responded_by && (
        <p className="border border-black p-3 font-medium break-words">
          {proposal.status === "accepted" ? "Accepted" : "Declined"} by {proposal.responded_by} on{" "}
          {formatDate(proposal.responded_at)}
        </p>
      )}
    </article>
  );
}
