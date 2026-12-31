import { z } from "zod";

import { formatDate, formatMoney } from "@/lib/hr/format";
import { isSameOrigin } from "@/lib/same-origin";
import { siteUrl } from "@/lib/server/alerts";
import { findEmailAccount, sendEmail } from "@/lib/server/email";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const claimSchema = z.object({
  number: z.string(),
  token: z.string().regex(/^[0-9a-f]{64}$/),
  to: z.string(),
  customer: z.string(),
  business: z.string(),
  reply_to: z.string(),
  balance: z.number(),
  due_date: z.string(),
});

const KINDS = {
  invoice: {
    name: "invoice",
    claim: "claim_invoice_email",
    argument: "target_invoice",
    path: "i",
    action: "View or print it",
    summary: (amount: string, date: string) => `${amount} is due by ${date}.`,
  },
  proposal: {
    name: "proposal",
    claim: "claim_proposal_email",
    argument: "target_proposal",
    path: "p",
    action: "Read it and give your answer",
    summary: (amount: string, date: string) => `The total is ${amount} and the price is valid until ${date}.`,
  },
} as const;

const reply = (status: number, message: string) => Response.json({ message }, { status });

/**
 * Emails one invoice or proposal. The browser only says which one: the address, amount and link all come
 * from the database, which also checks permission and the daily limit.
 */
export async function sendDocumentEmail(request: Request, kind: keyof typeof KINDS, idField: string) {
  const { name, claim: action, argument, path, action: linkText, summary: describe } = KINDS[kind];
  if (!isSameOrigin(request)) return reply(403, "Request not allowed.");
  if (!isSupabaseConfigured()) return reply(503, "Email sending is not set up yet.");

  const body = z.object({ [idField]: z.uuid() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "The request could not be read.");
  const id = body.data[idField];

  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return reply(401, `Log in to send ${name}s.`);

  const { data: row } = await supabase.from(`${kind}s`).select("organisation_id").eq("id", id).maybeSingle();
  const account = row ? await findEmailAccount(supabase, String(row.organisation_id)) : null;
  if (row && !account) return reply(503, "Email sending is not set up yet.");
  const { data, error } = await supabase.rpc(action, { [argument]: id });
  if (error) {
    if (error.code === "22023" || error.code === "54000") return reply(409, `${error.message}.`);
    return reply(error.code === "42501" ? 403 : 500, `This ${name} cannot be sent.`);
  }
  const claim = claimSchema.safeParse(data);
  if (!claim.success || !account) return reply(500, `This ${name} cannot be sent.`);

  const { number, token, to, customer, business, reply_to: replyTo, balance, due_date: date } = claim.data;
  const link = new URL(`/${path}/${token}`, siteUrl(request)).toString();
  const isSent = await sendEmail(account, {
    business,
    to,
    replyTo,
    subject: `${kind === "invoice" ? "Invoice" : "Proposal"} ${number} from ${business}`,
    paragraphs: [
      `Hello ${customer},`,
      `Here is ${name} ${number} from ${business}. ${describe(formatMoney(balance), formatDate(date))}`,
    ],
    link: { text: linkText, url: link },
    closing: "Reply to this email if you have a question.",
    // A double click within the same minute sends one email, not two.
    key: `${name}-${id}-${Math.floor(Date.now() / 60_000)}`,
  });
  if (!isSent) return reply(502, "The email could not be sent. Please try again in a minute.");
  return Response.json({ sentTo: to });
}
