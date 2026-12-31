import "server-only";

import { integrationPurpose, openSecret } from "@/lib/server/secret-box";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

export interface EmailAccount {
  apiKey: string;
  from: string;
}

export const joinAccount = ({ apiKey, from }: EmailAccount) => `${from}\n${apiKey}`;

/** The app's own sending account, used by companies that have not connected theirs. */
export function builtInAccount(): EmailAccount | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.INVOICE_FROM_EMAIL?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

/** The company's own email account when it has one. */
export async function findEmailAccount(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  organisationId: string,
): Promise<EmailAccount | null> {
  // An error means the database has not had this update yet, so the built-in account carries on working.
  const { data } = await supabase.rpc("get_email_account", { target_org: organisationId });
  if (typeof data !== "string") return builtInAccount();
  const [from, apiKey] = openSecret(data, integrationPurpose(organisationId, "resend"))?.split("\n") ?? [];
  // A company that chose its own address never has emails sent from a different one.
  return from && apiKey ? { from, apiKey } : null;
}

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

/** Keeps text on one line and free of characters that have a meaning in an email header. */
const headerText = (value: string) =>
  value
    .replace(/[\r\n"<>\\]+/g, " ")
    .trim()
    .slice(0, 200);

interface Email {
  business: string;
  to: string;
  replyTo: string;
  subject: string;
  paragraphs: string[];
  link?: { text: string; url: string };
  closing?: string;
  /** The same key is only ever sent once. */
  key: string;
}

export async function sendEmail(account: EmailAccount, email: Email): Promise<boolean> {
  const { business, to, replyTo, subject, paragraphs, link, closing, key } = email;
  const text = [...paragraphs, link && `${link.text}: ${link.url}`, closing].filter(Boolean).join("\n\n");
  const html = [
    ...paragraphs.map((words) => `<p>${escapeHtml(words).replaceAll("\n", "<br>")}</p>`),
    link && `<p><a href="${escapeHtml(link.url)}">${escapeHtml(link.text)}</a></p>`,
    closing && `<p>${escapeHtml(closing)}</p>`,
  ]
    .filter(Boolean)
    .join("");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${account.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({
      from: `"${headerText(business)}" <${account.from}>`,
      to: [to],
      reply_to: replyTo,
      subject: headerText(subject),
      text,
      html,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  return Boolean(response?.ok);
}
