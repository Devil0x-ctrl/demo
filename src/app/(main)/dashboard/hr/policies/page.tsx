import type { Metadata } from "next";

import { PoliciesView } from "./_components/policies-view";

export const metadata: Metadata = { title: "UK HR policies" };

export default function Page() {
  return <PoliciesView />;
}
