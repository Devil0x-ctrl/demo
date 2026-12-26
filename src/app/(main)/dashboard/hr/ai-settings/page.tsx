import type { Metadata } from "next";

import { AiSettingsView } from "./_components/ai-settings-view";

export const metadata: Metadata = { title: "AI & security" };

export default function Page() {
  return <AiSettingsView />;
}
