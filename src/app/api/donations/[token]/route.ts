import type { ClaimedBy } from "@/lib/hr/donations/platforms";
import { type Cell, flatten, guessMapping, readDonations } from "@/lib/hr/donations/read";
import { todayKey } from "@/lib/hr/format";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const answer = (status: number, message: string) => Response.json({ message }, { status });
const MAX_BYTES = 200_000;
const MAX_GIFTS = 100;

/** Reads the message without ever holding more than the limit. */
async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES || !request.body) return null;
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts).toString("utf8");
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
}

/**
 * Where Zapier and donation platforms send each gift. They have no login, so the long private link is the key.
 * It can add donations and nothing else, and the answer never says anything about the charity.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/donations/[token]">) {
  const { token } = await params;
  if (!isSupabaseConfigured() || !/^[0-9a-f]{64}$/.test(token)) return answer(404, "Not found.");
  const supabase = await createSupabaseServerClient();
  const link = await supabase.rpc("get_donation_link", { token });
  if (link.error) return answer(503, "Try again later.");
  if (!link.data) return answer(404, "Not found.");
  const { platform, gift_aid_by } = link.data as { platform: string; gift_aid_by: ClaimedBy };

  const text = await readBody(request);
  if (text === null) return answer(413, "Send up to 200 KB at a time.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return answer(400, "Send the donation as JSON.");
  }
  const wrapped = body !== null && typeof body === "object" && "donations" in body ? body.donations : body;
  const items = Array.isArray(wrapped) ? wrapped : [wrapped];
  if (items.length === 0 || items.length > MAX_GIFTS) return answer(400, `Send between 1 and ${MAX_GIFTS} donations.`);

  const today = todayKey();
  const donations = [];
  const problems: { item: number; reason: string }[] = [];
  for (const [index, item] of items.entries()) {
    const parts = flatten(item);
    const mapping = guessMapping(parts.map(([heading]) => heading));
    const row: Cell[] = parts.map(([, cell]) => cell);
    const read = readDonations([row], mapping, { platform, claimedBy: gift_aid_by, today, defaultDate: today });
    donations.push(...read.donations);
    problems.push(...read.skipped.map(({ reason }) => ({ item: index + 1, reason })));
  }
  if (donations.length === 0)
    return Response.json({ message: "No donation could be read.", problems }, { status: 422 });

  const { data, error } = await supabase.rpc("receive_donations", { token, donations });
  if (error) {
    if (error.code === "54000") return answer(429, "This link has reached its limit for today.");
    return answer(error.code === "22023" ? 400 : 503, "The donation could not be saved.");
  }
  if (!data) return answer(404, "Not found.");
  return Response.json({ ...(data as object), problems });
}
