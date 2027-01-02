import type { Metadata } from "next";

import { ClearedView } from "./_components/cleared-view";

export const metadata: Metadata = { title: "Cleared to work" };

export default function Page() {
  return <ClearedView />;
}
