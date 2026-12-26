import type { Metadata } from "next";

import { RightToWorkView } from "./_components/right-to-work-view";

export const metadata: Metadata = { title: "Visa & right to work" };

export default function Page() {
  return <RightToWorkView />;
}
