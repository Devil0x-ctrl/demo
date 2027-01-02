import type { CSSProperties } from "react";

import { type InvoiceDesign, readColour, readDesign } from "@/lib/hr/invoice-design";

import { FormalDesign, PayFirstDesign, SimpleDesign, TradeDesign } from "./invoice-designs";
import type { DesignProps } from "./invoice-parts";

const DESIGNS = {
  simple: SimpleDesign,
  trade: TradeDesign,
  pay_first: PayFirstDesign,
  formal: FormalDesign,
} satisfies Record<InvoiceDesign, unknown>;

interface InvoiceDocumentProps extends DesignProps {
  /** The company's design and colour as they are today, like the logo. Checked here, so any value is safe. */
  design?: string | null;
  colour?: string | null;
}

/** The invoice itself, used in the app, on the customer's link and on paper. Always dark writing on white. */
export function InvoiceDocument({ invoice, logo, design, colour }: Readonly<InvoiceDocumentProps>) {
  const Design = DESIGNS[readDesign(design)];
  return (
    <article
      className="@container min-w-0 rounded-lg bg-white text-sm text-black [print-color-adjust:exact] [--edge:0px]"
      style={{ "--ink": readColour(colour) } as CSSProperties}
    >
      <Design invoice={invoice} logo={logo} />
    </article>
  );
}
