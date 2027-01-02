import { AGENTS, type AgentId, isAgentId } from "@/lib/hr/ai/agents";
import { formatDate, formatMoney } from "@/lib/hr/format";
import { invoiceBalance, isOverdue } from "@/lib/hr/invoice";

import { COMPANY_PAGES } from "./company-pages";
import type { HelpStep, PageHelp, Situation } from "./types";
import { recordHelp, workPageHelp } from "./work-pages";

const ROOT = "/dashboard/hr";

/** What the specialist pages have besides the chat. */
const AGENT_STEPS: Partial<Record<AgentId, HelpStep[]>> = {
  analytics: [
    { on: "summary", text: "The main figures, worked out from your records." },
    { on: { card: "Headcount" }, text: "Charts you can point at, or show as a table." },
  ],
  compensation: [
    { on: { card: "Scenario" }, text: "Type a rise and a budget. Nothing is changed in your records." },
    { on: "summary", text: "What the idea would cost in a year." },
  ],
  hrbp: [
    { on: { card: "Case context" }, text: "Say what has happened, using initials and not names." },
    { on: { card: "Structured manager action plan" }, text: "It sets out fair steps to follow, one by one." },
  ],
  "market-pricing": [
    { on: { card: "Compare a role" }, text: "See if your pay is low, about right or high for a job." },
    { on: { card: "Add a benchmark record" }, text: "Add pay figures you trust, and where they came from." },
  ],
};

function agentHelp(agent: AgentId): PageHelp {
  const { title, intro, suggestions } = AGENTS[agent];
  const [example] = suggestions;
  return {
    title: `Meet the ${title}`,
    what: intro,
    steps: [
      ...(AGENT_STEPS[agent] ?? []),
      {
        on: "chat",
        text: `Press a question or type your own, such as “${example.endsWith("?") ? example : `${example}.`}” It only knows what your own login may see.`,
      },
    ],
    question: null,
  };
}

function invoiceHelp(id: string, { data, can }: Situation): PageHelp | null {
  if (!can.finance) return null;
  const invoice = data.invoices.find((row) => row.id === id);
  if (!invoice && id !== "new") return null;
  if (!invoice || invoice.status === "draft") {
    return {
      title: "How do I write an invoice?",
      what: "Fill in the left side and watch the finished invoice on the right. The sums and the VAT are done for you.",
      steps: [
        { on: { card: "Details" }, text: "Choose the customer. The due date is filled in from your usual terms." },
        { on: { card: "What are you charging for?" }, text: "One line for each thing, with the price before VAT." },
        { on: { card: "Preview" }, text: "Exactly what your customer will get. Press Design to change how it looks." },
        {
          on: { button: "Issue invoice" },
          text: "This gives it a number, and after that it cannot be changed. Save draft if you are not ready.",
        },
      ],
    };
  }
  const balance = formatMoney(invoiceBalance(invoice));
  let now = `${balance} is due by ${formatDate(invoice.due_date)}.`;
  if (invoice.status === "paid") now = "This one is paid.";
  else if (invoice.status === "void") now = "This one was cancelled.";
  else if (isOverdue(invoice)) now = `${balance} is late. It was due on ${formatDate(invoice.due_date)}.`;
  return {
    title: "What can I do with this invoice?",
    what: "It is finished and locked. Send it, print it, and write down the money when it arrives.",
    now,
    steps: [
      { on: { card: "Send it" }, text: "Email it. In your own company, customers also get a private link to open it." },
      { on: { card: "Payment" }, text: "Record what they paid, even if it is only part of it." },
      { on: { button: "Design" }, text: "Change how all your invoices look. The figures never change." },
      { on: { button: "Print or save PDF" }, text: "Get a clean copy to print or attach." },
    ],
  };
}

function proposalHelp(id: string, { data, can }: Situation): PageHelp | null {
  if (!can.viewWork) return null;
  const proposal = data.proposals.find((row) => row.id === id);
  if (!proposal && id !== "new") return null;
  if (!proposal || proposal.status === "draft") {
    return {
      title: "How do I write a proposal?",
      what: "Pick the kind of work and most of the words are written for you. Change anything you like.",
      steps: [
        { on: { card: "1. Who is it for?" }, text: "Choose the customer and how long the offer lasts." },
        {
          on: { card: "2. What will you do?" },
          text: "What is included, and what is not. This avoids arguments later.",
        },
        { on: { card: "3. What will it cost?" }, text: "Add prices, or let the app work them out." },
        { on: { card: "Preview" }, text: "What your customer will see." },
      ],
    };
  }
  return {
    title: "Did they say yes?",
    what: "The finished offer. Send it, see the answer, then turn a yes into an invoice.",
    now: {
      sent: "It is waiting for an answer.",
      accepted: `They said yes. ${proposal.invoiced_percent}% has been invoiced so far.`,
      declined: "They said no this time.",
      withdrawn: "You took this one back.",
    }[proposal.status],
    steps: [
      { on: { card: "Answer" }, text: "Their answer. If they told you by phone, you can record it here." },
      { on: { card: "Get paid" }, text: "Invoice all of it, or only a part, such as a deposit." },
      { on: { card: "Send it" }, text: "Email it, or copy the link." },
    ],
  };
}

/**
 * The helper for a page, and the name it is remembered by. All records share one name, so opening
 * twenty of them does not explain the same thing twenty times.
 */
export function getPageHelp(pathname: string, situation: Situation): { key: string; help: PageHelp } | null {
  if (pathname !== ROOT && !pathname.startsWith(`${ROOT}/`)) return null;
  const path = pathname.slice(ROOT.length + 1).replace(/\/$/, "");
  const [section, id, rest] = path.split("/");
  const named = (key: string, help: PageHelp | null) => help && { key, help };

  if (Object.hasOwn(COMPANY_PAGES, path)) return named(path || "home", COMPANY_PAGES[path](situation));
  if (section === "work" && id && rest) return named("record", recordHelp(id, rest, situation));
  if (section === "work" && id) return named(path, workPageHelp(id, situation));
  if (section === "invoices" && id && !rest) return named("invoice", invoiceHelp(id, situation));
  if (section === "proposals" && id && !rest) return named("proposal", proposalHelp(id, situation));
  if (section === "ai-workspace") {
    const agent = id ?? "assistant";
    return isAgentId(agent) && !rest ? named(`agent-${agent}`, agentHelp(agent)) : null;
  }
  return null;
}
