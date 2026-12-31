import { z } from "zod";

import { WORK_AGENT_IDS } from "@/lib/hr/agents/agents";
import { fillGaps, type Gap, hasLink, lateWords, WORDS, type WordsKind } from "@/lib/hr/agents/words";
import { daysBetween, formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import { siteUrl } from "@/lib/server/alerts";
import { findEmailAccount, sendEmail } from "@/lib/server/email";
import { databaseReply, openSession, reply } from "@/lib/server/session";

const words = z.object({ subject: z.string().trim().min(3).max(150), body: z.string().trim().min(20).max(3000) });
const bodySchema = z.object({
  agent: z.enum(WORK_AGENT_IDS),
  record: z.uuid(),
  /** What a person read and approved. Left out when the agent sends its standard words by itself. */
  words: words.optional(),
});

const claimSchema = z.object({
  action: z.string(),
  organisation: z.string(),
  to: z.string(),
  name: z.string(),
  business: z.string(),
  reply_to: z.string(),
  number: z.string().nullish(),
  amount: z.number().nullish(),
  due: z.string().nullish(),
  path: z.enum(["i", "p"]).nullish(),
  token: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullish(),
});

function automaticWords(agent: string, due: string): WordsKind {
  const today = todayKey();
  if (agent === "proposals") return daysBetween(today, due) <= 3 ? "proposal_ending" : "proposal_follow";
  return lateWords(daysBetween(due, today));
}

/**
 * Sends one email an agent prepared. The browser says which record and which words. Who it goes to, who it is
 * from and the link inside all come from the database, which also checks the role, the timing and the daily limit.
 */
export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Check the subject and message, then try again.");
  const { agent, record, words: chosen } = body.data;
  if (chosen && hasLink(`${chosen.subject}\n${chosen.body}`)) {
    return reply(400, "Take out the web or email address. The link they need is added for you.");
  }
  const account = await findEmailAccount(session.supabase, session.workspace.organisation.id);
  if (!account) return reply(503, "Email sending is not set up yet.");

  const { data, error } = await session.supabase.rpc("claim_agent_email", {
    target_agent: agent,
    target_record: record,
    automatic: !chosen,
  });
  if (error?.code === "54000") return reply(429, `${error.message}.`);
  if (error) return databaseReply(error);
  const claim = claimSchema.safeParse(data);
  const release = async (action: string) => {
    await session.supabase.rpc("release_agent_email", { target_action: action });
  };
  if (!claim.success || claim.data.organisation !== session.workspace.organisation.id) {
    if (typeof data?.action === "string") await release(data.action);
    return reply(409, "This email could not be prepared.");
  }

  const { action, to, name, business, reply_to: replyTo, number, amount, due, path, token } = claim.data;
  const values: Partial<Record<Gap, string>> = {
    NAME: name,
    BUSINESS: business,
    NUMBER: number ?? "",
    AMOUNT: formatMoney(amount ?? 0),
    DATE: due ? formatDate(due) : "",
    DAYS: due ? `${daysBetween(due, todayKey())} days` : "",
  };
  const message = chosen ?? WORDS[automaticWords(agent, due ?? todayKey())];
  const isSent = await sendEmail(account, {
    business,
    to,
    replyTo,
    subject: fillGaps(message.subject, values),
    paragraphs: fillGaps(message.body, values)
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
    link:
      path && token
        ? {
            text: path === "i" ? "View or print the invoice" : "Read it and give your answer",
            url: new URL(`/${path}/${token}`, siteUrl(request)).toString(),
          }
        : undefined,
    key: `agent-${action}`,
  });
  if (isSent) return Response.json({ sentTo: to });
  await release(action);
  return reply(502, "The email could not be sent. Please try again in a minute.");
}
