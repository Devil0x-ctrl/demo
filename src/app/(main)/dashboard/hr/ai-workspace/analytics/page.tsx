import type { Metadata } from "next";

import { HrChat } from "../../_components/hr-chat";
import { ReportsView } from "../../reports/_components/reports-view";

export const metadata: Metadata = { title: "Analytics agent" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <HrChat agent="analytics" />
      <ReportsView />
    </div>
  );
}
