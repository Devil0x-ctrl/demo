import type { Metadata } from "next";

import { LettingsHome } from "./_components/lettings-home";

export const metadata: Metadata = { title: "Lettings today" };

export default function Page() {
  return <LettingsHome />;
}
