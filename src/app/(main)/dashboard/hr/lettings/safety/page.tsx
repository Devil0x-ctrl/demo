import type { Metadata } from "next";

import { SafetyGrid } from "../_components/safety-grid";

export const metadata: Metadata = { title: "Safety dates" };

export default function Page() {
  return <SafetyGrid />;
}
