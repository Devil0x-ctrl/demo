import type { SupabaseClient } from "@supabase/supabase-js";

import type { Organisation, OrgRole, Workspace } from "./types";

interface MembershipRow {
  role: OrgRole;
  organisations: Organisation;
}

/** The signed-in person's workspace, or null when they have not joined a company yet. */
export async function getLiveWorkspace(supabase: SupabaseClient): Promise<Workspace | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("organisation_memberships")
    .select("role, organisations(id, name, legal_name, company_number, industry, employee_band)")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle()
    .overrideTypes<MembershipRow, { merge: false }>();
  if (error) throw new Error(`Could not load your workspace: ${error.message}`);
  if (!data) return null;

  const name = typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : "";
  return {
    mode: "live",
    organisation: data.organisations,
    role: data.role,
    user: { id: user.id, name: name || (user.email ?? "Account"), email: user.email ?? "" },
  };
}
