import type { Permissions } from "../permissions";
import type { HrData, HrTable, OrgRole } from "../types";
import type { AgentId } from "./agents";

export const TOPICS = {
  people: "Staff, reviews and training",
  time: "Leave, rotas and hours",
  pay: "Pay and expenses",
  hiring: "Hiring",
  legal: "Contracts and compliance",
  work: "Customers' work and projects",
  spending: "Bills and budgets",
} as const;

export type Topic = keyof typeof TOPICS;
export const TOPIC_IDS = Object.keys(TOPICS) as Topic[];

/** The most each role can ever ask the AI about. A company can take topics away but cannot add any. */
export const ROLE_TOPICS: Record<OrgRole, readonly Topic[]> = {
  owner: TOPIC_IDS,
  admin: TOPIC_IDS,
  hr_manager: ["people", "time", "pay", "hiring", "legal", "work"],
  manager: ["people", "time", "work"],
  payroll: ["time", "pay", "spending"],
  legal: ["legal"],
  it: [],
  employee: [],
};

export const DEFAULT_DAILY_LIMIT = 50;

export const allowedTopics = (role: OrgRole, companyChoice: readonly string[] | null): Topic[] =>
  ROLE_TOPICS[role].filter((topic) => companyChoice === null || companyChoice.includes(topic));

/** Which topic opens each table. `null` means everyone, and "never" means the AI does not get it at all. */
const TABLE_TOPICS: Record<HrTable, readonly Topic[] | null | "never"> = {
  employees: ["people", "time", "pay", "hiring"],
  shifts: ["time"],
  timesheets: ["time", "pay"],
  leave_types: null,
  leave_requests: ["time"],
  pay_rates: ["pay"],
  pay_runs: ["pay"],
  pay_run_items: ["pay"],
  employee_documents: "never",
  candidates: ["hiring"],
  expenses: ["pay"],
  onboarding_tasks: ["people"],
  performance_goals: ["people"],
  right_to_work_checks: ["people"],
  benefits: null,
  policies: null,
  company_records: ["legal"],
  billing_profiles: "never",
  customers: "never",
  invoices: "never",
  industry_records: ["work"],
  proposals: "never",
  people_records: null,
  finance_records: null,
  surveys: "never",
  survey_participation: "never",
  integrations: "never",
  ai_role_rules: "never",
};

export const AI_TABLES = (Object.keys(TABLE_TOPICS) as HrTable[]).filter((table) => TABLE_TOPICS[table] !== "never");

const PEOPLE_MODULE_TOPICS: Record<string, readonly Topic[]> = {
  job_openings: ["hiring"],
  interviews: ["hiring"],
  contractors: ["people", "legal"],
  shift_offers: ["time"],
  reward_statements: ["pay"],
  planned_roles: ["pay"],
};
/** Kept from the AI for everyone, because of what people write in them. */
const PRIVATE_MODULES = new Set(["help_cases", "journeys", "feedback"]);
/** Published to the whole company already. */
const SHARED_STAGES: Record<string, string> = {
  articles: "published",
  training_courses: "available",
  opportunities: "open",
  recognition: "shared",
};

/**
 * Cuts the records down to what this person may ask about, before the AI is involved at all. It is the real
 * protection: whatever anyone types, the AI cannot repeat something it was never given.
 */
export function limitData(data: HrData, topics: readonly Topic[], ownEmployeeId: string | null): HrData {
  const has = (needed: readonly Topic[]) => needed.some((topic) => topics.includes(topic));
  const isOwn = (row: { id: string; employee_id?: string | null }) =>
    ownEmployeeId !== null && row.employee_id === ownEmployeeId;

  const limited = Object.fromEntries(
    Object.entries(TABLE_TOPICS).map(([name, needed]) => {
      const rows = data[name as HrTable] as { id: string; employee_id?: string | null }[];
      if (needed === "never") return [name, []];
      if (needed === null || has(needed)) return [name, rows];
      return [name, name === "employees" ? rows.filter((row) => row.id === ownEmployeeId) : rows.filter(isOwn)];
    }),
  ) as unknown as HrData;

  return {
    ...limited,
    // Contact details never go to the AI.
    employees: limited.employees.map((person) => ({ ...person, work_email: null, phone: null })),
    policies: limited.policies.filter((policy) => policy.status === "published"),
    people_records: data.people_records.filter(
      (row) =>
        !PRIVATE_MODULES.has(row.module) &&
        (SHARED_STAGES[row.module] === row.status ||
          has(PEOPLE_MODULE_TOPICS[row.module] ?? ["people"]) ||
          (isOwn(row) &&
            !["talent_reviews", "succession"].includes(row.module) &&
            !(["reviews", "reward_statements"].includes(row.module) && !["shared", "signed"].includes(row.status)))),
    ),
    finance_records: data.finance_records.filter((row) =>
      has(row.module === "contracts" ? ["legal", "spending"] : ["spending"]),
    ),
  };
}

/** The same cut for what the tools offer. */
export const limitPermissions = (can: Permissions, topics: readonly Topic[]): Permissions => ({
  ...can,
  manageHr: can.manageHr && topics.includes("people"),
  review: can.review && (topics.includes("people") || topics.includes("time")),
  payroll: can.payroll && topics.includes("pay"),
  viewPay: can.viewPay && topics.includes("pay"),
  finance: can.finance && topics.includes("spending"),
  legal: can.legal && topics.includes("legal"),
  manageWork: can.manageWork && topics.includes("work"),
  viewWork: can.viewWork && topics.includes("work"),
  reviewTimesheets: can.reviewTimesheets && topics.includes("time"),
  reviewExpenses: can.reviewExpenses && topics.includes("pay"),
});

/** The topic each helper is about. The main assistant is open to everyone and adapts to their topics. */
export const AGENT_TOPICS: Record<AgentId, Topic | null> = {
  assistant: null,
  analytics: "people",
  compensation: "pay",
  "market-pricing": "pay",
  hrbp: "people",
  recruiting: "hiring",
  performance: "people",
  learning: "people",
  rota: "time",
  payroll: "pay",
  planning: "pay",
  spending: "spending",
  lettings: "work",
  invoicing: "spending",
  legal: "legal",
};

export const canUseAgent = (agent: AgentId, topics: readonly Topic[]) => {
  const topic = AGENT_TOPICS[agent];
  return topic === null || topics.includes(topic);
};
