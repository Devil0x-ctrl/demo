import { addDays, daysBetween, formatDate, formatMoney, toDateKey, todayKey } from "../format";
import { invoiceBalance } from "../invoice";
import { rentAccounts } from "../lettings/money";
import { fullName, isCurrentEmployee, latestRightToWork } from "../metrics";
import type { HrData } from "../types";
import { workUrl } from "../work";
import { type AgentRule, WORK_AGENTS, type WorkAgentId } from "./agents";
import { type GapValues, lateWords, type WordsKind } from "./words";

export interface AgentAction {
  agent: WorkAgentId;
  record_id: string;
  outcome: "sent" | "opened" | "later";
  is_auto?: boolean;
  created_at: string;
}

interface JobBase {
  /** The record it is about. */
  id: string;
  agent: WorkAgentId;
  title: string;
  why: string;
  urgent: boolean;
  /** Where to read more. */
  href: string;
}

export interface EmailJob extends JobBase {
  type: "email";
  words: WordsKind;
  values: GapValues;
  to: string;
  /** The customer's own page for an invoice or quote. */
  path: string | null;
  /** The company lets this one go by itself. */
  canRun: boolean;
}

export interface TaskJob extends JobBase {
  type: "task";
  button: string;
}

export type AgentJob = EmailJob | TaskJob;

const HR = "/dashboard/hr";
const SOON = 3;
const sayDays = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;
const dayOf = (moment: string) => toDateKey(new Date(moment));

interface Context {
  data: HrData;
  rule: AgentRule;
  actions: readonly AgentAction[];
  today: string;
}

function invoiceJobs({ data, rule, today, business }: Context & { business: string }): AgentJob[] {
  return data.invoices.flatMap((invoice): AgentJob[] => {
    const href = `${HR}/invoices/${invoice.id}`;
    const base = { id: invoice.id, agent: "invoices" as const, href };
    if (invoice.status === "draft") {
      const customer = data.customers.find((row) => row.id === invoice.customer_id)?.name ?? "a customer";
      return [
        {
          ...base,
          type: "task",
          title: `Finish the invoice for ${customer}`,
          why: `${formatMoney(Number(invoice.total))}, still a draft. Nobody can pay it until you issue it.`,
          urgent: false,
          button: "Open draft",
        },
      ];
    }
    const balance = invoiceBalance(invoice);
    if (invoice.status !== "issued" || balance <= 0) return [];
    const buyer = invoice.buyer?.name ?? "the customer";
    const late = daysBetween(invoice.due_date, today);
    const amount = formatMoney(balance);
    if (!invoice.buyer?.email) {
      return late >= rule.first_days
        ? [
            {
              ...base,
              type: "task",
              title: `Contact ${buyer} about ${invoice.number}`,
              why: `${amount} is ${sayDays(late)} overdue, and the invoice has no email address.`,
              urgent: true,
              button: "Open invoice",
            },
          ]
        : [];
    }
    const email = (words: WordsKind, title: string, why: string, urgent: boolean): AgentJob => ({
      ...base,
      type: "email",
      title,
      why,
      urgent,
      words,
      to: invoice.buyer?.email ?? "",
      path: invoice.public_token ? `/i/${invoice.public_token}` : null,
      canRun: rule.mode === "auto" && late >= rule.first_days,
      values: {
        NAME: invoice.buyer?.contact_name || buyer,
        NUMBER: invoice.number ?? "",
        AMOUNT: amount,
        DATE: formatDate(invoice.due_date),
        DAYS: sayDays(late),
        BUSINESS: invoice.seller?.business_name ?? business,
      },
    });
    if (late >= rule.first_days) {
      return [
        email(
          lateWords(late),
          `Remind ${buyer} about ${invoice.number}`,
          `${amount} is ${sayDays(late)} overdue.`,
          true,
        ),
      ];
    }
    if (late > 0) return [];
    if (!invoice.last_sent_at) {
      return [
        email(
          "invoice_new",
          `Send ${invoice.number} to ${buyer}`,
          `${amount}. It has not been emailed from here.`,
          false,
        ),
      ];
    }
    // Someone who was sent it in the last few days does not need telling again.
    if (-late <= SOON && daysBetween(dayOf(invoice.last_sent_at), today) > SOON) {
      const when = late === 0 ? "today" : `in ${sayDays(-late)}`;
      return [email("invoice_soon", `Tell ${buyer} that ${invoice.number} is due`, `${amount} is due ${when}.`, false)];
    }
    return [];
  });
}

function proposalJobs({ data, rule, today, business }: Context & { business: string }): AgentJob[] {
  return data.proposals.flatMap((proposal): AgentJob[] => {
    const base = { id: proposal.id, agent: "proposals" as const, href: `${HR}/proposals/${proposal.id}` };
    const buyer = proposal.buyer?.name ?? "the customer";
    const amount = formatMoney(Number(proposal.total));
    if (proposal.status === "accepted" && Number(proposal.invoiced_percent) === 0) {
      return [
        {
          ...base,
          type: "task",
          title: `Invoice ${buyer} for ${proposal.number}`,
          why: `They said yes to ${amount}. Nothing has been invoiced yet.`,
          urgent: true,
          button: "Make the invoice",
        },
      ];
    }
    if (proposal.status !== "sent" || proposal.valid_until < today) return [];
    const waited = proposal.sent_at ? daysBetween(dayOf(proposal.sent_at), today) : 0;
    const left = daysBetween(today, proposal.valid_until);
    if (waited < rule.first_days) return [];
    const isEnding = left <= SOON;
    if (!proposal.buyer?.email) {
      return [
        {
          ...base,
          type: "task",
          title: `Call ${buyer} about ${proposal.number}`,
          why: `No answer for ${sayDays(waited)}, and the proposal has no email address.`,
          urgent: isEnding,
          button: "Open proposal",
        },
      ];
    }
    return [
      {
        ...base,
        type: "email",
        title: `Follow up ${proposal.number} with ${buyer}`,
        why: `${amount}. No answer for ${sayDays(waited)}${isEnding ? `, and it ends ${left === 0 ? "today" : `in ${sayDays(left)}`}` : ""}.`,
        urgent: isEnding,
        words: isEnding ? "proposal_ending" : "proposal_follow",
        to: proposal.buyer.email,
        path: proposal.public_token ? `/p/${proposal.public_token}` : null,
        canRun: rule.mode === "auto",
        values: {
          NAME: proposal.buyer.contact_name || buyer,
          NUMBER: proposal.number ?? "",
          AMOUNT: amount,
          DATE: formatDate(proposal.valid_until),
          BUSINESS: proposal.seller?.business_name ?? business,
        },
      },
    ];
  });
}

function rentJobs({ data, rule, today, business }: Context & { business: string }): AgentJob[] {
  return rentAccounts(data.industry_records, today).flatMap(({ tenancy, owed, since, daysLate }): AgentJob[] => {
    if (owed <= 0 || !since || daysLate < rule.first_days || tenancy.status === "ended") return [];
    const email = String(tenancy.data.email ?? "").trim();
    const base = {
      id: tenancy.id,
      agent: "rent" as const,
      href: workUrl("tenancies", tenancy.id),
      why: `${formatMoney(owed)} of rent is ${sayDays(daysLate)} late.`,
      urgent: daysLate >= 14,
    };
    if (!email) {
      return [{ ...base, type: "task", title: `Call ${tenancy.title} about rent`, button: "Open tenancy" }];
    }
    return [
      {
        ...base,
        type: "email",
        title: `Remind ${tenancy.title} about rent`,
        words: daysLate < 14 ? "rent_late" : "rent_later",
        to: email,
        path: null,
        canRun: false,
        values: {
          NAME: tenancy.title,
          AMOUNT: formatMoney(owed),
          DATE: formatDate(since),
          DAYS: sayDays(daysLate),
          BUSINESS: business,
        },
      },
    ];
  });
}

function peopleJobs({ data, rule, today, business }: Context & { business: string }): AgentJob[] {
  const current = data.employees.filter((person) => isCurrentEmployee(person));
  const find = (id: string) => current.find((person) => person.id === id);
  const limit = addDays(today, rule.first_days);
  const papers = latestRightToWork(data).flatMap((check): AgentJob[] => {
    const person = find(check.employee_id);
    if (!person || !check.expires_on || check.expires_on > limit) return [];
    const left = daysBetween(today, check.expires_on);
    const base = {
      id: person.id,
      agent: "people" as const,
      href: `${HR}/visa-status`,
      why: left < 0 ? `They ran out ${sayDays(-left)} ago.` : `They run out on ${formatDate(check.expires_on)}.`,
      urgent: left <= 28,
    };
    if (!person.work_email) {
      return [{ ...base, type: "task", title: `Ask ${fullName(person)} for new papers`, button: "Open right to work" }];
    }
    return [
      {
        ...base,
        type: "email",
        title: `Ask ${fullName(person)} for new right to work papers`,
        words: left < 0 ? "papers_ended" : "papers_ending",
        to: person.work_email,
        path: null,
        canRun: false,
        values: { NAME: person.first_name, DATE: formatDate(check.expires_on), BUSINESS: business },
      },
    ];
  });
  const waiting = data.leave_requests.filter((row) => row.status === "pending" && find(row.employee_id));
  const tasks = data.onboarding_tasks.filter(
    (row) => !row.completed_at && row.due_on && row.due_on < today && find(row.employee_id),
  );
  const todo: AgentJob[] = [];
  if (waiting.length > 0) {
    todo.push({
      type: "task",
      id: "leave",
      agent: "people",
      title: `Answer ${waiting.length} leave ${waiting.length === 1 ? "request" : "requests"}`,
      why: "People are waiting to make their plans.",
      urgent: waiting.some((row) => row.starts_on <= addDays(today, 7)),
      href: `${HR}/leave`,
      button: "Open leave",
    });
  }
  if (tasks.length > 0) {
    todo.push({
      type: "task",
      id: "tasks",
      agent: "people",
      title: `${tasks.length} starter or leaver ${tasks.length === 1 ? "task is" : "tasks are"} late`,
      why: `The first is "${tasks[0].title}".`,
      urgent: false,
      href: `${HR}/onboarding`,
      button: "Open tasks",
    });
  }
  return [...papers, ...todo];
}

const FINDERS: Record<WorkAgentId, (context: Context & { business: string }) => AgentJob[]> = {
  invoices: invoiceJobs,
  proposals: proposalJobs,
  rent: rentJobs,
  people: peopleJobs,
};

/** Everything one agent has ready. Emails already sent or put off are left out until it is time to ask again. */
export function findJobs(
  agent: WorkAgentId,
  data: HrData,
  rule: AgentRule,
  actions: readonly AgentAction[],
  company: string,
  today = todayKey(),
): AgentJob[] {
  if (!rule.enabled) return [];
  const business = data.billing_profiles[0]?.business_name ?? company;
  const rest = addDays(today, -rule.repeat_days);
  const resting = new Set(
    actions.filter((row) => row.agent === agent && dayOf(row.created_at) > rest).map((row) => row.record_id),
  );
  return FINDERS[agent]({ data, rule, actions, today, business })
    .filter((job) => job.type === "task" || !resting.has(job.id))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent));
}

export const ACTION_LABELS = { sent: "Emailed", opened: "Opened in your email app", later: "Put off" };
export const agentTitle = (agent: WorkAgentId) => WORK_AGENTS[agent].title;
