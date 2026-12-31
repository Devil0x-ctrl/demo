import type { Metadata } from "next";

import { builtInAccount } from "@/lib/server/email";

import { AgentsView } from "./_components/agents-view";

export const metadata: Metadata = { title: "AI agents" };

export default function Page() {
  return <AgentsView hasBuiltInEmail={builtInAccount() !== null} />;
}
