import type { Metadata } from "next";

import { PlanView } from "./_components/plan-view";

export const metadata: Metadata = { title: "Plan & payment" };

export default function Page() {
  return <PlanView />;
}
