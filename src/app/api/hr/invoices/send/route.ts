import { z } from "zod";

import { formatDate, formatMoney } from "@/lib/hr/format";
import { isSameOrigin } from "@/lib/same-origin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({ invoiceId: z.uuid() });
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

const reply = (status: number, message: string) => Response.json({ message }, { status });

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

/** Keeps text on one line and free of characters that have a meaning in an email header. */
const headerText = (value: string) => value.replace(/[\r\n"<>\\]+/g, " ").trim();

/**
 * Emails one issued invoice. The browser only says which invoice: the address, amount and link all come
 * from the database, which also checks permission and the daily limit.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply(403, "Request not allowed.");
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.INVOICE_FROM_EMAIL?.trim();
  if (!isSupabaseConfigured() || !apiKey || !from) return reply(503, "Email sending is not set up yet.");

  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "The request could not be read.");

  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return reply(401, "Log in to send invoices.");

  const { data, error } = await supabase.rpc("claim_invoice_email", { target_invoice: body.data.invoiceId });
  if (error) {
    if (error.code === "22023" || error.code === "54000") return reply(409, `${error.message}.`);
    return reply(error.code === "42501" ? 403 : 500, "This invoice cannot be sent.");
  }
  const claim = claimSchema.safeParse(data);
  if (!claim.success) return reply(500, "This invoice cannot be sent.");

  const { number, token, to, customer, business, reply_to: replyTo, balance, due_date: dueDate } = claim.data;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(request.url).origin;
  const link = new URL(`/i/${token}`, siteUrl).toString();
  const summary = `${formatMoney(balance)} is due by ${formatDate(dueDate)}.`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // A double click within the same minute sends one email, not two.
      "Idempotency-Key": `invoice-${body.data.invoiceId}-${Math.floor(Date.now() / 60_000)}`,
    },
    body: JSON.stringify({
      from: `"${headerText(business)}" <${from}>`,
      to: [to],
      reply_to: replyTo,
      subject: headerText(`Invoice ${number} from ${business}`),
      text: `Hello ${customer},\n\nHere is invoice ${number} from ${business}. ${summary}\n\nView or print it: ${link}\n\nReply to this email if you have a question.`,
      html: `<p>Hello ${escapeHtml(customer)},</p><p>Here is invoice ${escapeHtml(number)} from ${escapeHtml(business)}. ${escapeHtml(summary)}</p><p><a href="${escapeHtml(link)}">View or print your invoice</a></p><p>Reply to this email if you have a question.</p>`,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (!response?.ok) return reply(502, "The email could not be sent. Please try again in a minute.");
  return Response.json({ sentTo: to });
}
