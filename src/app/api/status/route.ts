import { createClient } from "@supabase/supabase-js";

import { getSupabasePublicConfig } from "@/lib/supabase/config";

/**
 * Says whether the database has the latest update. It asks as a stranger, so it never sees a record:
 * the database refuses both questions, and the kind of refusal shows if the parts are there.
 */
export async function GET() {
  const config = getSupabasePublicConfig();
  if (!config) return Response.json({ database: "not connected" }, { headers: { "Cache-Control": "no-store" } });
  const supabase = createClient(config.url, config.publishableKey, { auth: { persistSession: false } });
  const [speed, designs] = await Promise.all([
    supabase.rpc("my_memberships"),
    supabase.from("billing_profiles").select("logo, invoice_design").limit(1),
  ]);
  const isMissing = (code?: string) => ["PGRST202", "PGRST204", "42703", "42883"].includes(code ?? "");
  const isKnown = (code?: string) => !code || code === "42501" || isMissing(code);
  if (!isKnown(speed.error?.code) || !isKnown(designs.error?.code)) {
    return Response.json({ database: "no answer" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const isReady = !isMissing(speed.error?.code) && !isMissing(designs.error?.code);
  return Response.json(
    { database: isReady ? "up to date" : "needs database-update.sql" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
