import { formatDate, formatMoney } from "@/lib/hr/format";
import type { statement } from "@/lib/hr/lettings/money";

const WORDS: Record<string, string> = {
  rent_in: "Rent received",
  landlord_in: "Money from you",
  bill_out: "Bill paid",
  fee_out: "Our fee",
  tax_out: "Tax held back for HMRC",
  landlord_out: "Paid to you",
  refund_out: "Refund to the tenant",
};

export interface StatementHome {
  title: string;
  result: ReturnType<typeof statement>;
}

interface Props {
  business: {
    name: string;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    vat?: string | null;
  };
  landlord: string;
  from: string;
  to: string;
  homes: StatementHome[];
}

/** A landlord's statement, in the app, on their private page and on paper. Always black on white. */
export function LettingsStatement({ business, landlord, from, to, homes }: Readonly<Props>) {
  const add = (read: (home: StatementHome) => number) => homes.reduce((total, home) => total + read(home), 0);
  const totals: [string, number][] = [
    ["Rent received", add((home) => home.result.totals.rent)],
    ["Bills paid", -add((home) => home.result.totals.bills)],
    [`Our fees${business.vat ? ", with VAT" : ""}`, -add((home) => home.result.totals.fees)],
    ["Tax held back for HMRC", -add((home) => home.result.totals.tax)],
    ["Paid to you", add((home) => home.result.totals.paid)],
  ];
  const vat = add((home) => home.result.totals.feeVat);

  return (
    <article className="flex min-w-0 flex-col gap-8 rounded-lg bg-white p-6 text-sm text-black sm:p-10 print:p-0">
      <header className="flex flex-wrap justify-between gap-6">
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">{business.name}</p>
          {business.address && <p className="whitespace-pre-line">{business.address}</p>}
          <p>{[business.email, business.phone].filter(Boolean).join(" · ")}</p>
          {business.vat && <p>VAT number {business.vat}</p>}
        </div>
        <div className="flex flex-col gap-1 sm:text-right">
          <h2 className="text-2xl font-semibold">Landlord statement</h2>
          <p className="font-medium">{landlord}</p>
          <p>
            {formatDate(from)} to {formatDate(to)}
          </p>
        </div>
      </header>
      <dl className="flex flex-col gap-1 sm:ml-auto sm:w-80">
        {totals
          .filter(([label, value]) => value !== 0 || label === "Rent received" || label === "Paid to you")
          .map(([label, value]) => (
            <div
              key={label}
              className={
                label === "Paid to you"
                  ? "flex justify-between gap-6 border-t border-black pt-2 font-semibold"
                  : "flex justify-between gap-6"
              }
            >
              <dt>{label}</dt>
              <dd className="tabular-nums">{formatMoney(value)}</dd>
            </div>
          ))}
        {vat > 0 && <p className="pt-1 text-xs">Our fees include {formatMoney(vat)} VAT.</p>}
      </dl>
      {homes.map(({ title, result }) => (
        <section key={title} className="flex flex-col gap-2">
          <h3 className="font-semibold">{title}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-black">
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">What for</th>
                  <th className="py-2 pr-3 text-right font-semibold">In</th>
                  <th className="py-2 pr-3 text-right font-semibold">Out</th>
                  <th className="py-2 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-neutral-300">
                  <td className="py-2 pr-3" />
                  <td className="py-2 pr-3">Brought forward</td>
                  <td />
                  <td />
                  <td className="py-2 text-right tabular-nums">{formatMoney(result.opening)}</td>
                </tr>
                {result.lines.map(({ record, moneyIn, moneyOut, balance }) => (
                  <tr key={record.id} className="border-b border-neutral-300">
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDate(String(record.data.date))}</td>
                    <td className="py-2 pr-3">
                      {WORDS[String(record.data.kind)] ?? record.title}
                      {["rent_in", "bill_out", "refund_out"].includes(String(record.data.kind)) && `: ${record.title}`}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{moneyIn > 0 && formatMoney(moneyIn)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{moneyOut > 0 && formatMoney(moneyOut)}</td>
                    <td className="py-2 text-right tabular-nums">{formatMoney(balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </article>
  );
}
