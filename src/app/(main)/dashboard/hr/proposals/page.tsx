import type { Metadata } from "next";

import { ProposalsView } from "./_components/proposals-view";

export const metadata: Metadata = { title: "Proposals" };

export default function Page() {
  return <ProposalsView />;
}
