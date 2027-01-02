import { formatDate, formatMoney } from "@/lib/hr/format";

import {
  amountDue,
  Buyer,
  Dates,
  type DesignProps,
  documentTitle,
  Lines,
  Logo,
  oneLine,
  PayDetails,
  SellerDetails,
  SmallPrint,
  Stamp,
  sellerName,
  Totals,
} from "./invoice-parts";

const TWO = "grid gap-6 @lg:grid-cols-2 print:grid-cols-2";
const TINT = "bg-[color-mix(in_oklab,var(--ink)_8%,white)]";

/** Plain black and white. */
export function SimpleDesign({ invoice, logo }: Readonly<DesignProps>) {
  return (
    <div className="flex flex-col gap-8 p-6 @lg:p-10 print:p-0">
      <header className="flex flex-wrap justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <Logo invoice={invoice} logo={logo} className="mb-3 self-start" />
          <p className="text-lg font-semibold">{sellerName(invoice)}</p>
          <SellerDetails invoice={invoice} />
        </div>
        <div className="flex flex-col gap-1 @lg:text-right print:text-right">
          <h2 className="text-2xl font-semibold">{documentTitle(invoice)}</h2>
          <p className="font-medium">{invoice.number ?? "Draft"}</p>
          <Stamp invoice={invoice} />
        </div>
      </header>
      <section className={TWO}>
        <Buyer invoice={invoice} />
        <Dates invoice={invoice} />
      </section>
      <Lines invoice={invoice} />
      <div className={TWO}>
        <div>
          <PayDetails invoice={invoice} />
        </div>
        <Totals invoice={invoice} />
      </div>
      <SmallPrint invoice={invoice} />
    </div>
  );
}

/** A coloured heading and a filled total, with labour and materials added up. */
export function TradeDesign({ invoice, logo }: Readonly<DesignProps>) {
  return (
    <div className="flex flex-col gap-8 pb-6 [--edge:--spacing(3)] @lg:pb-10 print:pb-0">
      <header className="flex flex-wrap items-center justify-between gap-6 rounded-t-lg bg-(--ink) p-6 text-white @lg:px-10 @lg:py-8 print:rounded-none print:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          {/* Any logo is readable on white, whatever the heading colour. */}
          <Logo invoice={invoice} logo={logo} className="max-h-16 max-w-44 rounded-md bg-white p-2" />
          <p className="min-w-0 text-2xl leading-tight font-bold break-words">{sellerName(invoice)}</p>
        </div>
        <div className="flex flex-col gap-1 @lg:text-right print:text-right">
          <h2 className="text-xl font-semibold">{documentTitle(invoice)}</h2>
          <p className="font-medium">{invoice.number ?? "Draft"}</p>
          <Stamp invoice={invoice} />
        </div>
      </header>
      <div className="flex flex-col gap-8 px-6 @lg:px-10 print:px-0">
        <section className="grid gap-6 @lg:grid-cols-[1fr_1fr_1.1fr] print:grid-cols-[1fr_1fr_1.1fr]">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="font-semibold text-(--ink)">From</h3>
            <SellerDetails isNarrow invoice={invoice} />
          </div>
          <Buyer invoice={invoice} heading="text-(--ink)" />
          <Dates invoice={invoice} />
        </section>
        <Lines invoice={invoice} head={`${TINT} text-(--ink)`} />
        <div className={TWO}>
          <div>
            <PayDetails invoice={invoice} heading="text-(--ink)" />
          </div>
          <Totals
            splitLabour
            invoice={invoice}
            due="mt-2 rounded-md bg-(--ink) px-3 py-2.5 text-base font-semibold text-white"
          />
        </div>
        <SmallPrint invoice={invoice} />
      </div>
    </div>
  );
}

/** The amount, the date and how to pay sit above everything else. */
export function PayFirstDesign({ invoice, logo }: Readonly<DesignProps>) {
  const isOwed = invoice.status === "issued" || invoice.status === "draft";
  return (
    <div className="flex flex-col gap-8 p-6 @lg:p-10 print:p-0">
      <header className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          <Logo invoice={invoice} logo={logo} className="max-h-16 max-w-48" />
          <p className="text-lg font-semibold">{sellerName(invoice)}</p>
        </div>
        <div className="@lg:text-right print:text-right">
          <h2 className="font-semibold">{documentTitle(invoice)}</h2>
          <p>{invoice.number ?? "Draft"}</p>
        </div>
      </header>
      <section className={`${TWO} break-inside-avoid rounded-xl ${TINT} p-6`}>
        <div className="flex flex-col gap-1">
          <p>{isOwed ? "Please pay" : "Still to pay"}</p>
          <p className="text-4xl font-semibold tracking-tight text-(--ink) tabular-nums">
            {formatMoney(amountDue(invoice))}
          </p>
          {isOwed ? (
            <p className="font-medium">by {formatDate(invoice.due_date)}</p>
          ) : (
            <Stamp invoice={invoice} className="text-(--ink)" />
          )}
        </div>
        <PayDetails invoice={invoice} heading="text-(--ink)" />
      </section>
      <section className="grid gap-6 @lg:grid-cols-[1fr_1fr_1.1fr] print:grid-cols-[1fr_1fr_1.1fr]">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-semibold">From</h3>
          <SellerDetails isNarrow invoice={invoice} />
        </div>
        <Buyer invoice={invoice} />
        <Dates invoice={invoice} />
      </section>
      <Lines invoice={invoice} head="border-b-2 border-(--ink)" />
      <div className={TWO}>
        <div className="hidden @lg:block print:block" />
        <Totals invoice={invoice} due="border-t-2 border-(--ink) pt-2 text-base font-semibold" />
      </div>
      <SmallPrint invoice={invoice} />
    </div>
  );
}

/** A letterhead, in the style of a professional firm. */
export function FormalDesign({ invoice, logo }: Readonly<DesignProps>) {
  const { seller } = invoice;
  const registered = [
    seller?.company_number && `Company number ${seller.company_number}`,
    seller?.vat_number && `VAT number ${seller.vat_number}`,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-8 p-6 font-serif @lg:p-12 print:p-0">
      <header className="flex flex-col items-center gap-2 border-b-4 border-double border-(--ink) pb-6 text-center">
        <Logo invoice={invoice} logo={logo} className="mb-1" />
        <p className="text-3xl leading-tight text-(--ink)">{sellerName(invoice)}</p>
        {seller && (
          <>
            <p>{oneLine(seller.address)}</p>
            <p className="break-words">{[seller.email, seller.phone].filter(Boolean).join(" · ")}</p>
          </>
        )}
      </header>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-xl">
          {documentTitle(invoice)} <span className="text-(--ink)">{invoice.number ?? "Draft"}</span>
        </h2>
        <Stamp invoice={invoice} className="text-(--ink)" />
      </div>
      <section className={TWO}>
        <Buyer invoice={invoice} />
        <Dates invoice={invoice} />
      </section>
      <Lines invoice={invoice} head="border-y border-(--ink)" />
      <div className={TWO}>
        <div>
          <PayDetails invoice={invoice} />
        </div>
        <Totals
          invoice={invoice}
          due="mt-1 border-t border-b-4 border-double border-(--ink) py-2 text-base font-semibold"
        />
      </div>
      <SmallPrint invoice={invoice} />
      {registered.length > 0 && (
        <p className="border-t border-neutral-300 pt-4 text-center text-neutral-600">{registered.join(" · ")}</p>
      )}
    </div>
  );
}
