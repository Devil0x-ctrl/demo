import type { Metadata } from "next";

import { OrgChartView } from "./_components/org-chart-view";

export const metadata: Metadata = { title: "Org chart" };

export default function Page() {
  return <OrgChartView />;
}
