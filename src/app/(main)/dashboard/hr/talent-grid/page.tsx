import type { Metadata } from "next";

import { TalentGridView } from "./_components/talent-grid-view";

export const metadata: Metadata = { title: "Talent grid" };

export default function Page() {
  return <TalentGridView />;
}
