import type { Metadata } from "next";

import { ShiftsView } from "./_components/shifts-view";

export const metadata: Metadata = { title: "Shifts" };

export default function Page() {
  return <ShiftsView />;
}
