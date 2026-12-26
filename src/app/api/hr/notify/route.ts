import { z } from "zod";

import { ALERT_IDS, ALERTS, type AlertId } from "@/lib/hr/alerts";
import { postAlert, siteUrl } from "@/lib/server/alerts";
import { integrationPurpose, openSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";

const bodySchema = z.object({ alert: z.enum(ALERT_IDS as [AlertId, ...AlertId[]]), recordId: z.uuid() });
const claimSchema = z.array(z.object({ kind: z.string(), ciphertext: z.string() }));

/** Sends an alert for a new record. The database checks the record is real, is theirs and has not been sent before. */
export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "The request could not be read.");
  const organisationId = session.workspace.organisation.id;
  const { data, error } = await session.supabase.rpc("claim_alert", {
    target_org: organisationId,
    alert: body.data.alert,
    target_record: body.data.recordId,
  });
  if (error) return databaseReply(error);
  const { text, path } = ALERTS[body.data.alert];
  const link = new URL(path, siteUrl(request)).toString();
  const results = await Promise.all(
    (claimSchema.safeParse(data).data ?? []).map(({ kind, ciphertext }) => {
      const webhook = openSecret(ciphertext, integrationPurpose(organisationId, kind));
      return webhook ? postAlert(kind, webhook, text, link) : false;
    }),
  );
  return Response.json({ sent: results.filter(Boolean).length });
}
