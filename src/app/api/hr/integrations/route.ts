import { z } from "zod";

import { isWebhook } from "@/lib/hr/alerts";
import { isEmail } from "@/lib/hr/invoice";
import { getPermissions } from "@/lib/hr/permissions";
import { postAlert, siteUrl } from "@/lib/server/alerts";
import { searchCompanies } from "@/lib/server/companies-house";
import { joinAccount, sendEmail } from "@/lib/server/email";
import { canStoreSecrets, integrationPurpose, sealSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";

const bodySchema = z.object({
  kind: z.enum(["slack", "teams", "companies_house", "resend"]),
  secret: z.string().trim().min(10).max(1500),
  /** The address emails come from. Only for email. */
  from: z.string().trim().max(254).optional(),
});

/** Tests a connection for real, then stores its key locked. */
export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  if (!getPermissions(session.workspace.role).connect) return reply(403, "Your login does not allow this.");
  if (!canStoreSecrets()) return reply(503, "This is not available yet. We are still setting it up.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Paste the whole address or key.");

  const { kind, secret, from } = body.data;
  if (kind === "resend") {
    if (!/^re_[A-Za-z0-9_-]{8,200}$/.test(secret)) return reply(400, "A Resend key starts with re_. Copy it again.");
    if (!from || !isEmail(from)) return reply(400, "Enter the email address your messages should come from.");
    const isSent = await sendEmail(
      { apiKey: secret, from },
      {
        business: session.workspace.organisation.name,
        to: session.workspace.user.email,
        replyTo: from,
        subject: "Your email is connected",
        paragraphs: ["This is a test. Your app can now send emails from this address."],
        key: `connect-${crypto.randomUUID()}`,
      },
    );
    if (!isSent) {
      return reply(400, "The test email could not be sent. Check the key, and that Resend has verified your domain.");
    }
  } else if (kind === "companies_house") {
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
  // The address is locked in with the key, so nobody can later send from a different one.
  const { data, error } = await session.supabase.rpc("save_integration_secret", {
    target_org: organisationId,
    target_kind: kind,
    new_ciphertext: sealSecret(
      kind === "resend" ? joinAccount({ apiKey: secret, from: from ?? "" }) : secret,
      integrationPurpose(organisationId, kind),
    ),
  });
  if (error) return databaseReply(error);
  if (kind === "resend") {
    await session.supabase
      .from("integrations")
      .update({ settings: { from: from ?? "" } })
      .eq("id", (data as { id: string }).id);
  }
  return Response.json({ status: "connected" });
}
