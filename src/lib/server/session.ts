import "server-only";

import { getLiveWorkspace } from "@/lib/hr/workspace";
import { isSameOrigin } from "@/lib/same-origin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const reply = (status: number, message: string) => Response.json({ message }, { status });

/** Checks where a request came from and who sent it. Returns a ready answer when either is wrong. */
export async function openSession(request: Request) {
  if (!isSameOrigin(request)) return { refused: reply(403, "Request not allowed.") } as const;
  if (!isSupabaseConfigured())
    return { refused: reply(503, "This works in your own workspace, not in the demo.") } as const;
  const supabase = await createSupabaseServerClient();
  const workspace = await getLiveWorkspace(supabase);
  if (!workspace) return { refused: reply(401, "Log in first.") } as const;
  return { supabase, workspace } as const;
}

/** Turns a database error into a safe reply. Messages written for people have the code 22023. */
export const databaseReply = (error: { code?: string; message: string }) => {
  if (error.code === "22023") return reply(409, `${error.message}.`);
  if (error.code === "42501") return reply(403, "Your login does not allow this.");
  return reply(500, "That could not be saved. Try again.");
};
