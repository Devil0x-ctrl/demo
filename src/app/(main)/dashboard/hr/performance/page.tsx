import type { Metadata } from "next";

import { PerformanceView } from "./_components/performance-view";

export const metadata: Metadata = { title: "Performance & goals" };

export default function Page() {
  return <PerformanceView />;
}
