import { z } from "zod";

import { isSameOrigin } from "@/lib/same-origin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/),
  accept: z.boolean(),
  name: z.string().trim().min(2).max(100),
});

const reply = (status: number, message: string) => Response.json({ message }, { status });

/** A customer's answer. They have no account, so the private link is what proves they may answer. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply(403, "Request not allowed.");
  if (!isSupabaseConfigured()) return reply(503, "Online answers are not set up yet.");
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Enter your full name.");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("respond_to_proposal", {
    token: body.data.token,
    accept: body.data.accept,
    responder: body.data.name,
  });
  if (error) {
    return error.code === "22023" ? reply(409, `${error.message}.`) : reply(500, "Your answer was not saved.");
  }
  return Response.json({ status: data });
}
