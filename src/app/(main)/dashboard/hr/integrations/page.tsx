import type { Metadata } from "next";

import { isSupabaseConfigured } from "@/lib/supabase/config";

import { IntegrationsView } from "./_components/integrations-view";

export const metadata: Metadata = { title: "Integrations" };

export default function Page() {
  return <IntegrationsView databaseConnected={isSupabaseConfigured()} />;
}
