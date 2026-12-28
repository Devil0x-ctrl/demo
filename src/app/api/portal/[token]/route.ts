import { z } from "zod";

import { JPEG, MAX_PHOTO_LENGTH, MAX_PHOTOS } from "@/lib/hr/lettings/portal";
import { isSameOrigin } from "@/lib/same-origin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const answer = (status: number, message: string) => Response.json({ message }, { status });
const MAX_BYTES = MAX_PHOTOS * MAX_PHOTO_LENGTH + 20_000;

const schema = z.object({
  action: z.enum(["report", "message", "approve", "quote", "book", "done", "confirm"]),
  target: z.uuid().nullable(),
  answer: z.strictObject({
    title: z.string().max(200).optional(),
    kind: z.string().max(20).optional(),
    priority: z.string().max(20).optional(),
    phone: z.string().max(40).optional(),
    access: z.string().max(300).optional(),
    photos: z.array(z.string().max(MAX_PHOTO_LENGTH).regex(JPEG)).max(MAX_PHOTOS).optional(),
    message: z.string().max(2000).optional(),
    amount: z.number().min(0).max(1_000_000).optional(),
    date: z.iso.date().optional(),
    yes: z.boolean().optional(),
  }),
});

/** Saves one press on a private page. There is no login: the long link is the key, and the database checks it. */
export async function POST(request: Request, { params }: RouteContext<"/api/portal/[token]">) {
  if (!isSameOrigin(request)) return answer(403, "Request not allowed.");
  const { token } = await params;
  if (!isSupabaseConfigured() || !/^[0-9a-f]{64}$/.test(token)) return answer(404, "Not found.");
  if (Number(request.headers.get("content-length") ?? MAX_BYTES + 1) > MAX_BYTES)
    return answer(413, "Those photos are too big.");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return answer(400, "One of the answers is not valid.");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("portal_act", { token, ...parsed.data });
  if (!error) return Response.json({ ok: true });
  // Messages written for people have these two codes. Anything else stays private.
  if (error.code === "22023") return answer(409, `${error.message}.`);
  if (error.code === "54000") return answer(429, `${error.message}.`);
  return answer(503, "That could not be saved. Try again.");
}
