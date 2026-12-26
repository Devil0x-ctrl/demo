import type { Metadata } from "next";

import { HrChat } from "../../_components/hr-chat";
import { MarketPricingView } from "./_components/market-pricing-view";

export const metadata: Metadata = { title: "AI market pricing" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <MarketPricingView />
      <HrChat agent="market-pricing" />
    </div>
  );
}
