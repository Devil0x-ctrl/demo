import type { WorkAgentId } from "./agents";

/**
 * An email with gaps in it. The gaps are filled from the record afterwards, so the AI can improve the words
 * without ever being told who they are for or being able to change an amount.
 */
export interface EmailWords {
  subject: string;
  body: string;
}

export type WordsKind =
  | "invoice_new"
  | "invoice_soon"
  | "invoice_late"
  | "invoice_later"
  | "invoice_final"
  | "proposal_follow"
  | "proposal_ending"
  | "rent_late"
  | "rent_later"
  | "papers_ending"
  | "papers_ended";

/** The longer an invoice goes unpaid, the firmer the words. */
export function lateWords(days: number): WordsKind {
  if (days < 14) return "invoice_late";
  return days < 30 ? "invoice_later" : "invoice_final";
}

export const GAPS = ["NAME", "NUMBER", "AMOUNT", "DATE", "DAYS", "BUSINESS"] as const;
export type Gap = (typeof GAPS)[number];
export type GapValues = Partial<Record<Gap, string>>;

const SIGN = "Kind regards,\n[BUSINESS]";
const letter = (...lines: string[]) => ["Hello [NAME],", ...lines, SIGN].join("\n\n");

export const WORDS: Record<WordsKind, EmailWords & { agent: WorkAgentId; needs: Gap[] }> = {
  invoice_new: {
    agent: "invoices",
    needs: ["NUMBER", "AMOUNT", "DATE"],
    subject: "Invoice [NUMBER] from [BUSINESS]",
    body: letter("Here is invoice [NUMBER]. [AMOUNT] is due by [DATE].", "Thank you for your business."),
  },
  invoice_soon: {
    agent: "invoices",
    needs: ["NUMBER", "AMOUNT", "DATE"],
    subject: "Invoice [NUMBER] is due soon",
    body: letter(
      "A quick note that invoice [NUMBER] for [AMOUNT] is due by [DATE].",
      "If you have already arranged it, thank you. There is nothing more to do.",
    ),
  },
  invoice_late: {
    agent: "invoices",
    needs: ["NUMBER", "AMOUNT", "DATE"],
    subject: "Reminder: invoice [NUMBER]",
    body: letter(
      "Invoice [NUMBER] was due on [DATE] and we have not seen the payment of [AMOUNT] yet. It may have slipped through or crossed with this email.",
      "Please could you pay it this week, or tell us if something is wrong with it?",
    ),
  },
  invoice_later: {
    agent: "invoices",
    needs: ["NUMBER", "AMOUNT", "DAYS"],
    subject: "Invoice [NUMBER] is overdue",
    body: letter(
      "Invoice [NUMBER] is now [DAYS] overdue and [AMOUNT] is still unpaid.",
      "Please pay it now, or reply with the date we can expect it. If you disagree with any part of it, tell us and we will sort it out.",
    ),
  },
  invoice_final: {
    agent: "invoices",
    needs: ["NUMBER", "AMOUNT", "DAYS"],
    subject: "Please pay invoice [NUMBER] now",
    body: letter(
      "We have written before about invoice [NUMBER]. It is [DAYS] overdue and [AMOUNT] is unpaid.",
      "Please pay it in full within seven days, or reply so that we can agree a plan. If we do not hear from you, we will have to consider our next steps.",
    ),
  },
  proposal_follow: {
    agent: "proposals",
    needs: ["NUMBER", "DATE"],
    subject: "Your proposal [NUMBER] from [BUSINESS]",
    body: letter(
      "We sent you proposal [NUMBER] for [AMOUNT] and wanted to check it reached you.",
      "Is there anything you would like changed or explained? The price stands until [DATE].",
    ),
  },
  proposal_ending: {
    agent: "proposals",
    needs: ["NUMBER", "DATE"],
    subject: "Proposal [NUMBER] ends on [DATE]",
    body: letter(
      "Proposal [NUMBER] for [AMOUNT] ends on [DATE]. If you would like to go ahead, you can say yes online before then.",
      "If the time is not right, just reply and let us know.",
    ),
  },
  rent_late: {
    agent: "rent",
    needs: ["AMOUNT", "DATE"],
    subject: "Your rent",
    body: letter(
      "We have not received [AMOUNT] of the rent that was due on [DATE]. It may have crossed with this message.",
      "Please send it today, or tell us when to expect it.",
    ),
  },
  rent_later: {
    agent: "rent",
    needs: ["AMOUNT", "DAYS"],
    subject: "Your rent is overdue",
    body: letter(
      "Your rent account is [AMOUNT] behind. The oldest unpaid rent is [DAYS] late.",
      "Please pay it now, or contact us this week so that we can agree a plan. If you are struggling with money, we would rather know early.",
      "Free, private help is available from Citizens Advice, Shelter and StepChange.",
    ),
  },
  papers_ending: {
    agent: "people",
    needs: ["DATE"],
    subject: "Your right to work papers",
    body: letter(
      "The right to work papers we hold for you run out on [DATE]. Please could you show us your new ones, or a share code, before then?",
      "If you are waiting for a decision, tell us now and we will explain what happens next.",
    ),
  },
  papers_ended: {
    agent: "people",
    needs: ["DATE"],
    subject: "Your right to work papers have run out",
    body: letter(
      "The right to work papers we hold for you ran out on [DATE]. Please contact us today with your new ones, or a share code.",
      "If you have applied and are waiting, bring your proof of application. You may still be able to work.",
    ),
  },
};

export const fillGaps = (template: string, values: GapValues) =>
  template.replace(/\[([A-Z]+)\]/g, (whole, name: string) => values[name as Gap] ?? whole);

/** Web and email addresses. The app adds the one link that is needed, so words never carry their own. */
const LINK = /(?:https?:|www\.|\b[\w-]+\.(?:com|net|org|co|uk|io|info|biz|link|ly|me|app|xyz|top|site|online)\b)/i;
export const hasLink = (value: string) => LINK.test(value);

/** Checks what the AI wrote. Anything it made up, such as a figure or a link, means its version is not used. */
export function readAiWords(answer: string, kind: WordsKind): EmailWords | null {
  const match = /^\s*subject:\s*(.+)\n+([\s\S]+)$/i.exec(answer.replace(/\r/g, "").trim());
  if (!match) return null;
  const subject = match[1].trim().slice(0, 150);
  const body = match[2].trim();
  const both = `${subject}\n${body}`;
  const gaps = [...both.matchAll(/\[([^\]]*)\]/g)].map((gap) => gap[1]);
  const isKnown = gaps.every((gap) => GAPS.includes(gap as Gap));
  const hasAll = [...WORDS[kind].needs, "NAME", "BUSINESS"].every((gap) => gaps.includes(gap));
  if (!isKnown || !hasAll || /[\d£$€]/.test(both) || hasLink(both) || body.length > 2000 || body.length < 40)
    return null;
  return { subject, body };
}
