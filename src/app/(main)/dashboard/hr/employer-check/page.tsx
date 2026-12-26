import type { Metadata } from "next";

import { EmployerCheckView } from "./_components/employer-check-view";

export const metadata: Metadata = { title: "UK employer check" };

export default function Page() {
  return <EmployerCheckView />;
}
