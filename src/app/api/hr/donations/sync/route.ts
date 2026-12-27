import { z } from "zod";

import { addResults, type ImportResult, NO_RESULT } from "@/lib/hr/donations/merge";
import { FIRST_SYNC_DAYS, LINKED_KINDS, LOOK_BACK_DAYS } from "@/lib/hr/donations/platforms";
import { addDays, todayKey } from "@/lib/hr/format";
import { getPermissions } from "@/lib/hr/permissions";
import { fetchDonationPage } from "@/lib/server/donation-platforms";
import { integrationPurpose, openSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";

export const maxDuration = 120;

const bodySchema = z.object({
  kind: z.enum(LINKED_KINDS as ["donorbox", "stripe"]),
  cursor: z
    .string()
    .regex(/^(\d{1,5}|(ch|py)_\w{5,60})$/)
    .nullish(),
});
const PAGES_AT_ONCE = 5;

/** Collects new gifts, a few pages at a time. The browser asks again until `next` is empty. */
export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  if (!getPermissions(session.workspace.role).manageWork) return reply(403, "Your login does not allow this.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Choose a linked platform.");

  const { kind } = body.data;
  const organisationId = session.workspace.organisation.id;
  const account = await session.supabase.rpc("get_donation_account", { target_org: organisationId, target_kind: kind });
  if (account.error) return databaseReply(account.error);
  const saved = account.data as { ciphertext: string; last_sync: string | null; gift_aid_by: string | null } | null;
  if (!saved) return reply(404, "This platform is not linked.");
  const secret = openSecret(saved.ciphertext, integrationPurpose(organisationId, kind));
  if (!secret) return reply(409, "The saved key can no longer be opened. Link the platform again.");

  const since = saved.last_sync
    ? addDays(saved.last_sync.slice(0, 10), -LOOK_BACK_DAYS)
    : addDays(todayKey(), -FIRST_SYNC_DAYS);
  const claimedBy = saved.gift_aid_by === "platform" ? "platform" : "us";
  let next: string | null = body.data.cursor ?? null;
  let skipped = 0;
  let total: ImportResult = NO_RESULT;
  for (let count = 0; count < PAGES_AT_ONCE; count += 1) {
    const result = await fetchDonationPage(kind, secret, since, claimedBy, next);
    if (!result.ok) return reply(502, result.message);
    skipped += result.page.skipped;
    next = result.page.next;
    if (result.page.donations.length > 0) {
      const stored = await session.supabase.rpc("import_donations", {
        target_org: organisationId,
        donations: result.page.donations,
      });
      if (stored.error) return databaseReply(stored.error);
      total = addResults(total, stored.data as ImportResult);
    }
    if (!next) break;
  }
  if (!next) {
    const finished = await session.supabase.rpc("finish_donation_sync", {
      target_org: organisationId,
      target_kind: kind,
    });
    if (finished.error) return databaseReply(finished.error);
  }
  return Response.json({ ...total, skipped, next });
}
