import type { Metadata } from "next";

import { BenefitsView } from "./_components/benefits-view";

export const metadata: Metadata = { title: "Benefits & rewards" };

export default function Page() {
  return <BenefitsView />;
}
