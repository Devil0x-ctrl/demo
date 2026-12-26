import type { Metadata } from "next";

import { CashFlowView } from "./_components/cash-flow-view";

export const metadata: Metadata = { title: "Cash flow" };

export default function Page() {
  return <CashFlowView />;
}
