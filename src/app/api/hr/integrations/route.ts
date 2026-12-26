import { z } from "zod";

import { isWebhook } from "@/lib/hr/alerts";
import { getPermissions } from "@/lib/hr/permissions";
import { postAlert, siteUrl } from "@/lib/server/alerts";
import { searchCompanies } from "@/lib/server/companies-house";
import { canStoreSecrets, integrationPurpose, sealSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";

const bodySchema = z.object({
  kind: z.enum(["slack", "teams", "companies_house"]),
  secret: z.string().trim().min(10).max(1500),
});

/** Tests a connection for real, then stores its key locked. */
export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  if (!getPermissions(session.workspace.role).connect) return reply(403, "Your login does not allow this.");
  if (!canStoreSecrets()) return reply(503, "Add APP_ENCRYPTION_KEY in Vercel first, so keys can be locked.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Paste the whole address or key.");

  const { kind, secret } = body.data;
  if (kind === "companies_house") {
    if (!/^[A-Za-z0-9-]{20,80}$/.test(secret) || !(await searchCompanies(secret, "Tesco")).ok) {
      return reply(400, "Companies House did not accept this key. Check it is a live REST key.");
    }
  } else {
    if (!isWebhook(kind, secret)) {
      return reply(
        400,
        kind === "slack"
          ? "This must start with https://hooks.slack.com/services/"
          : "This must be a Teams Workflows address.",
      );
    }
    if (!(await postAlert(kind, secret, "Your HR workspace is connected.", `${siteUrl(request)}/dashboard/hr`))) {
      return reply(400, "The test message could not be sent. Create a new address and try again.");
    }
  }
  const organisationId = session.workspace.organisation.id;
  const { error } = await session.supabase.rpc("save_integration_secret", {
    target_org: organisationId,
    target_kind: kind,
    new_ciphertext: sealSecret(secret, integrationPurpose(organisationId, kind)),
  });
  return error ? databaseReply(error) : Response.json({ status: "connected" });
}
