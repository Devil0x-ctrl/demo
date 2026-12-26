import type { Metadata } from "next";

import { Overview } from "./_components/overview";

export const metadata: Metadata = { title: "HR overview" };

export default function Page() {
  return <Overview />;
}
