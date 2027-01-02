import { createClient } from "@supabase/supabase-js";

import { getSupabasePublicConfig } from "@/lib/supabase/config";

/** The number of the newest file in supabase/migrations. */
const LATEST = 17;

/** Says whether the database has the latest update. It asks as a stranger, so it never sees a record. */
export async function GET() {
  const config = getSupabasePublicConfig();
  if (!config) return Response.json({ database: "not connected" }, { headers: { "Cache-Control": "no-store" } });
  const supabase = createClient(config.url, config.publishableKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("database_version");
  const isOld = ["PGRST202", "42883"].includes(error?.code ?? "") || (!error && Number(data) < LATEST);
  if (error && !isOld) {
    return Response.json({ database: "no answer" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(
    { database: isOld ? "needs database-update.sql" : "up to date" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
