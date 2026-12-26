import type { Metadata } from "next";

import { AccessView } from "./_components/access-view";

export const metadata: Metadata = { title: "Access & roles" };

export default function Page() {
  return <AccessView />;
}
