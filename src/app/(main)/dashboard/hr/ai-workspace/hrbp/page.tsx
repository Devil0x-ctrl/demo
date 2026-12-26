import type { Metadata } from "next";

import { HrChat } from "../../_components/hr-chat";
import { HrbpView } from "./_components/hrbp-view";

export const metadata: Metadata = { title: "HRBP agent" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <HrbpView />
      <HrChat agent="hrbp" />
    </div>
  );
}
