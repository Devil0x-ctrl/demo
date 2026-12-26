import type { Metadata } from "next";

import { WorkforcePlanView } from "./_components/workforce-plan-view";

export const metadata: Metadata = { title: "Workforce plan" };

export default function Page() {
  return <WorkforcePlanView />;
}
