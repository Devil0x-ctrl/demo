import type { Permissions } from "../permissions";
import type { OrgRole } from "../types";

export const AGENT_IDS = [
  "assistant",
  "analytics",
  "compensation",
  "market-pricing",
  "hrbp",
  "recruiting",
  "performance",
  "learning",
  "rota",
  "payroll",
  "planning",
  "spending",
  "legal",
  "lettings",
  "invoicing",
] as const;

export type AgentId = (typeof AGENT_IDS)[number];

interface Agent {
  title: string;
  intro: string;
  focus: string;
  suggestions: string[];
  /** Hidden from people without this permission. */
  needs?: keyof Permissions;
}

export const AGENTS: Record<AgentId, Agent> = {
  assistant: {
    title: "HR assistant",
    intro: "Ask about your people, leave, rotas, hours and compliance. It can also prepare changes for you to approve.",
    focus: "Help with day-to-day HR work across the whole workspace.",
    suggestions: [
      "What needs my attention today?",
      "Is anything overdue in our work this week?",
      "Who is off in the next two weeks?",
      "What should we fix on the UK employer check?",
      "Create an onboarding checklist for our newest starter",
    ],
  },
  analytics: {
    title: "Analytics agent",
    intro: "Ask questions about headcount, turnover, absence and people costs. Answers use your live records.",
    focus:
      "Analyse workforce data. State the period and the definition behind each figure, and point out small samples.",
    suggestions: [
      "How has headcount changed this year?",
      "Which department has taken the most leave?",
      "Compare salary cost by department",
    ],
  },
  compensation: {
    title: "Compensation agent",
    intro: "Test pay review ideas against current salaries before you decide.",
    focus:
      "Help plan pay reviews. Use calculatePayReview for every calculation. Never recommend pay using protected characteristics, and suggest an equal pay check for larger reviews.",
    suggestions: [
      "What would a 3% rise for everyone cost?",
      "Compare a 2% and a 4% rise for Operations",
      "Who has no pay rate recorded?",
    ],
  },
  "market-pricing": {
    title: "Market pricing agent",
    intro: "Work through how your pay compares with benchmarks you provide.",
    focus:
      "Help compare pay with market data the user supplies. You have no live salary feed, so never state a market salary as fact. Ask for the source, date and sample size of any benchmark.",
    suggestions: [
      "Which roles should we benchmark first?",
      "What makes a salary benchmark reliable?",
      "List our current salaries by job title",
    ],
  },
  hrbp: {
    title: "HRBP agent",
    intro: "Prepare fair, structured conversations and follow-up plans. Use initials for sensitive cases.",
    focus:
      "Coach managers through people issues: check facts, company policy and consistency, hear the employee, agree proportionate steps, follow up. Refer to the Acas Code of Practice where it is relevant. Recommend qualified HR or legal advice for dismissal, discrimination, whistleblowing, grievance, safeguarding or health matters.",
    suggestions: [
      "Prepare a return-to-work conversation",
      "Plan a first conversation about missed deadlines",
      "Draft questions for a probation review",
    ],
  },
  recruiting: {
    title: "Hiring helper",
    intro: "Keep hiring moving: open jobs, interviews that need scores, and fair questions to ask.",
    focus:
      "Help with hiring using job openings and interviews. Write job adverts and matching interview questions based only on what the job needs. Summarise scores and evidence, but never rank, choose or reject a candidate.",
    suggestions: [
      "Which interviews still need scores?",
      "Write five fair interview questions for a warehouse job",
      "Which job openings need attention?",
    ],
    needs: "manageHr",
  },
  performance: {
    title: "Review helper",
    intro: "Turn goals and check-ins into fair, clear reviews.",
    focus:
      "Help managers prepare reviews and check-ins from goals and review records. Ask for real examples, point out vague or biased wording, and leave the rating to the manager.",
    suggestions: [
      "Which reviews are due?",
      "Who has not had a check-in lately?",
      "Help me write a fair review with examples",
    ],
    needs: "review",
  },
  learning: {
    title: "Training helper",
    intro: "See who needs training, what is about to run out and where skills are missing.",
    focus:
      "Help plan training and skills using training records, courses and skills. Suggest learning steps that fit the job.",
    suggestions: [
      "Who has overdue training?",
      "Which certificates run out soon?",
      "Which skills does only one person have?",
    ],
    needs: "review",
  },
  rota: {
    title: "Rota helper",
    intro: "Find gaps in cover, swap requests and people working long hours.",
    focus:
      "Help with rotas, cover, hours and shift swaps. Check leave and hours before suggesting anyone, spread extra shifts fairly, and use proposeShift for changes.",
    suggestions: ["Which shift swaps need cover?", "Who worked the most hours lately?", "Who is off next week?"],
    needs: "review",
  },
  payroll: {
    title: "Payroll checker",
    intro: "Find problems before pay day.",
    focus:
      "Check pay records before a pay run: missing rates, hours waiting for approval and expenses to pay back. State clearly that tax and National Insurance are worked out in payroll software, not here.",
    suggestions: ["What should I fix before pay day?", "Who has no pay rate?", "Which hours are waiting for approval?"],
    needs: "payroll",
  },
  planning: {
    title: "Planning helper",
    intro: "Compare plans for how many people you need and what they cost.",
    focus:
      "Help compare workforce plans using getPlans and planned roles. Say which assumptions matter most, and never present an estimate as certain.",
    suggestions: [
      "Compare the cost of each workforce plan",
      "Which planned roles start soonest?",
      "What if hiring is delayed?",
    ],
    needs: "manageHr",
  },
  spending: {
    title: "Spending helper",
    intro: "Watch bills, budgets and contracts.",
    focus:
      "Help control spending using bills, suppliers, purchase requests, budgets and contracts. Point out possible duplicates, unchecked bank details and notice dates. You are not an accountant or solicitor.",
    suggestions: [
      "Which bills are due or look wrong?",
      "Which contracts need notice soon?",
      "Which budgets are nearly used up?",
    ],
    needs: "finance",
  },
  lettings: {
    title: "Lettings helper",
    intro: "Ask about rent owed, repairs, safety dates and homes to let, or get help with an advert or a reply.",
    focus:
      "Help a lettings agency. Use getLettings first for rent, landlords' money, repairs, safety dates and homes to let, and getRecords for anything else. When asked to write an advert, use only recorded facts and say what is missing. When asked about a repair, put safety first: for a gas smell give the National Gas Emergency Service, 0800 111 999, and for fire or injury 999. Never suggest choosing tenants by a protected characteristic, children or benefits. Explain the Renters' Rights Act in general terms for England, and say when to get legal advice before serving a notice.",
    suggestions: [
      "Who owes rent, and for how long?",
      "Which repairs need me today?",
      "Which safety checks are late or missing?",
      "Write an advert for our empty home",
      "Can we raise the rent on one of our tenancies?",
    ],
    needs: "viewWork",
  },
  invoicing: {
    title: "Invoice agent",
    intro: "Tell it what to invoice in your own words, or ask it who to remind. You approve everything first.",
    focus:
      "Help with invoices. When asked to make an invoice, use proposeInvoice with exactly what the person said. If the customer, the work or a price is missing, ask for it; never guess a price. When asked who owes money or who to remind, use proposeAgentWork with the invoices agent. You are never shown customers or invoices, so say the app will show them. For VAT, CIS and late payment, explain the UK rules in general terms and suggest an accountant for anything unusual.",
    suggestions: [
      "Make an invoice",
      "Who should I remind about an invoice?",
      "What has to be on a UK invoice?",
      "What can I do if a customer does not pay?",
    ],
    needs: "finance",
  },
  legal: {
    title: "Legal helper",
    intro: "Ask about your contracts, notice dates, licences and UK employer duties.",
    focus:
      "Help the legal team and owners. Use getRecords with the module contracts, getCompliance and searchHelp for the company's own position. Explain UK law in general terms, say which part of the UK it covers, and separate what the law says from what a contract says. Always say when a solicitor should check it. Never say something is definitely lawful or unlawful.",
    suggestions: [
      "Which contracts need notice soon?",
      "Which licences or insurance run out next?",
      "What should a supplier contract cover?",
      "What are our main duties as a UK employer?",
    ],
    needs: "legal",
  },
};

/** Questions that suit each kind of login. */
export const ROLE_SUGGESTIONS: Partial<Record<OrgRole, string[]>> = {
  employee: [
    "How much leave do I have left?",
    "When is my next shift?",
    "What training do I need to do?",
    "Who do I tell if I am ill?",
  ],
  legal: [
    "Which contracts need notice soon?",
    "Which licences or insurance run out next?",
    "What are our main duties as a UK employer?",
  ],
  it: ["What do our policies say about equipment?", "How do I book a day off?"],
  payroll: [
    "What should I fix before pay day?",
    "Which hours are waiting for approval?",
    "Which bills are due or look wrong?",
  ],
  manager: ["What needs my attention today?", "Who is off in the next two weeks?", "Which reviews are due?"],
};

export const isAgentId = (value: unknown): value is AgentId => AGENT_IDS.includes(value as AgentId);
