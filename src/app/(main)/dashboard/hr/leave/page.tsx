import type { Metadata } from "next";

import { LeaveView } from "./_components/leave-view";

export const metadata: Metadata = { title: "Leave & absence" };

export default function Page() {
  return <LeaveView />;
}
