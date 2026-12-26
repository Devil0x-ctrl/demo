import type { Metadata } from "next";

import { HrChat } from "../../_components/hr-chat";
import { CompensationView } from "./_components/compensation-view";

export const metadata: Metadata = { title: "AI compensation planning" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <CompensationView />
      <HrChat agent="compensation" />
    </div>
  );
}
