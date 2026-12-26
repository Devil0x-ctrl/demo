import type { Metadata } from "next";

import { PayrollView } from "./_components/payroll-view";

export const metadata: Metadata = { title: "Payroll" };

export default function Page() {
  return <PayrollView />;
}
