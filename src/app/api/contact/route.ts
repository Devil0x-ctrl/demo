import { createClient } from "@supabase/supabase-js";

import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";
import { CONTACT_TOPICS, contactSchema } from "@/lib/contact";
import { isSameOrigin } from "@/lib/same-origin";
import { builtInAccount, sendEmail } from "@/lib/server/email";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const MAX_BODY = 20_000;
const refuse = (status: number, message: string) => Response.json({ message }, { status });

/** Saves a message from the contact page. Anyone can send one, and no login can read them back. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return refuse(403, "Request not allowed.");
  const text = await request.text();
  if (text.length > MAX_BODY) return refuse(413, "Your message is too long.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, "Your message could not be read.");
  }
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return refuse(400, parsed.error.issues[0]?.message ?? "Check the form and try again.");
  const { website, ...message } = parsed.data;
  // A program filled in the hidden box. It is told all went well, so it does not try another way.
  if (website) return Response.json({ sent: true });

  const config = getSupabasePublicConfig();
  if (!config) return refuse(503, "Messages cannot be sent from here yet.");
  const supabase = createClient(config.url, config.publishableKey, { auth: { persistSession: false } });
  const { data: id, error } = await supabase.rpc("send_contact_message", message);
  if (error) {
    return error.code === "54000"
      ? refuse(429, "We have had a lot of messages. Try again later.")
      : refuse(503, "Your message was not sent. Try again in a few minutes.");
  }

  // The saved copy is the one that counts, so a failed email never loses a message.
  const account = builtInAccount();
  if (account && LEGAL.email) {
    await sendEmail(account, {
      business: APP_CONFIG.name,
      to: LEGAL.email,
      replyTo: message.email,
      subject: `${CONTACT_TOPICS[message.topic]}: ${message.name}`,
      paragraphs: [`From ${message.name}, ${message.company || "no company given"}, ${message.email}`, message.message],
      key: `contact-${id}`,
    });
  }
  return Response.json({ sent: true });
}
