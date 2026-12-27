import "server-only";

import { cookies } from "next/headers";

import { DEMO_COOKIE } from "@/lib/demo-account";
import { DEMO_WORKSPACE } from "@/lib/hr/demo-data";
import type { Workspace } from "@/lib/hr/types";
import { getLiveWorkspace } from "@/lib/hr/workspace";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** True for demo visitors, and for a site with no database. Neither ever reads company records. */
export const isDemo = async () => !isSupabaseConfigured() || (await cookies()).has(DEMO_COOKIE);

/** The workspace to show, or null when someone has not joined a company yet. */
export const getWorkspace = async (): Promise<Workspace | null> =>
  (await isDemo()) ? DEMO_WORKSPACE : getLiveWorkspace(await createSupabaseServerClient());
