import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabasePublicConfig } from "./config";

export function createSupabaseBrowserClient(): SupabaseClient {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error("Supabase is not configured for this deployment.");
  return createBrowserClient(config.url, config.publishableKey);
}
