import type { Metadata } from "next";

import { PayRatesView } from "./_components/pay-rates-view";

export const metadata: Metadata = { title: "Pay rates" };

export default function Page() {
  return <PayRatesView />;
}
