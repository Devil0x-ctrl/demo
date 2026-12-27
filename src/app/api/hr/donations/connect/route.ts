import { z } from "zod";

import { addDays, todayKey } from "@/lib/hr/format";
import { getPermissions } from "@/lib/hr/permissions";
import { fetchDonationPage, joinSecret } from "@/lib/server/donation-platforms";
import { canStoreSecrets, integrationPurpose, sealSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";

const claimedBy = z.enum(["us", "platform"]);
const bodySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("donorbox"),
    login: z.email().max(200),
    secret: z
      .string()
      .trim()
      .regex(/^[\w.-]{10,300}$/),
    claimedBy,
  }),
  z.object({ kind: z.literal("stripe"), secret: z.string().trim().max(300), claimedBy }),
]);

/** Tries the key on the real platform, then stores it locked. */
export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  if (!getPermissions(session.workspace.role).connect) return reply(403, "Your login does not allow this.");
  if (!canStoreSecrets()) return reply(503, "Add APP_ENCRYPTION_KEY in Vercel first, so keys can be locked.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Check the details and paste the whole key.");

  const { kind, secret, claimedBy: giftAidBy } = body.data;
  if (kind === "stripe" && !/^rk_live_\w{10,}$/.test(secret)) {
    return reply(
      400,
      secret.startsWith("sk_")
        ? "This is a full key that can move money. Create a restricted key instead. It starts with rk_live_."
        : "Use a restricted live key. It starts with rk_live_.",
    );
  }
  const joined = joinSecret(kind, kind === "donorbox" ? body.data.login : "", secret);
  const test = await fetchDonationPage(kind, joined, addDays(todayKey(), -30), giftAidBy, null, 1);
  if (!test.ok) return reply(400, test.message);

  const organisationId = session.workspace.organisation.id;
  const { data, error } = await session.supabase.rpc("save_integration_secret", {
    target_org: organisationId,
    target_kind: kind,
    new_ciphertext: sealSecret(joined, integrationPurpose(organisationId, kind)),
  });
  if (error) return databaseReply(error);
  // Starting without a last visit makes the first collection go back as far as it can.
  const settings = await session.supabase
    .from("integrations")
    .update({ settings: { gift_aid_by: giftAidBy } })
    .eq("organisation_id", organisationId)
    .eq("id", (data as { id: string }).id);
  return settings.error ? databaseReply(settings.error) : Response.json({ status: "connected" });
}
