import type { BillingProfile, HrData, HrTable, OrgRole } from "./types";

type Row = { id: string; employee_id?: string | null; module?: string; status?: string };

/** What a line manager may see about their own team, besides leave, hours and shifts. */
const TEAM_MODULES = new Set([
  "reviews",
  "check_ins",
  "feedback",
  "development",
  "skills",
  "training",
  "assets",
  "shift_offers",
  "recognition",
]);
const OWN_MODULES = new Set(["check_ins", "development", "skills", "training", "help_cases", "assets", "shift_offers"]);
const OWN_WHEN_SHARED = new Set(["reviews", "feedback", "reward_statements"]);
const PUBLISHED: Record<string, string> = {
  training_courses: "available",
  articles: "published",
  opportunities: "open",
  recognition: "shared",
};

/**
 * Cuts the sample records down to what one person may read. A real company never needs this: its database applies
 * these rules before anything is sent. Tests load the sample into a real database and check that both agree.
 */
export function limitToRole(data: HrData, role: OrgRole, userId: string): HrData {
  const isAdmin = role === "owner" || role === "admin";
  const isHr = isAdmin || role === "hr_manager";
  const isFinance = isAdmin || role === "payroll";
  const isWork = isHr || role === "manager";
  const ownId = data.employees.find((person) => person.linked_user_id === userId)?.id;
  const team = new Set(
    role === "manager" && ownId
      ? data.employees.filter((person) => person.manager_employee_id === ownId).map((person) => person.id)
      : [],
  );
  const isOwn = (row: Row) => Boolean(ownId) && row.employee_id === ownId;
  const reviews = (row: Row) => isHr || (Boolean(row.employee_id) && team.has(row.employee_id ?? ""));

  const rules: Record<HrTable, (row: Row) => boolean> = {
    employees: (row) => isHr || role === "payroll" || row.id === ownId || team.has(row.id),
    shifts: (row) => reviews(row) || (row.status !== "draft" && isOwn(row)),
    timesheets: (row) => reviews(row) || role === "payroll" || isOwn(row),
    leave_types: () => true,
    leave_requests: (row) => reviews(row) || isOwn(row),
    pay_rates: () => isHr || role === "payroll",
    pay_runs: () => isFinance,
    pay_run_items: () => isFinance,
    employee_documents: () => isHr,
    candidates: () => isHr,
    expenses: (row) => reviews(row) || role === "payroll" || isOwn(row),
    onboarding_tasks: (row) => reviews(row) || isOwn(row),
    performance_goals: (row) => reviews(row) || isOwn(row),
    right_to_work_checks: () => isHr,
    benefits: () => true,
    policies: (row) => isHr || row.status === "published",
    company_records: () => isHr || role === "legal",
    billing_profiles: () => isFinance || isWork,
    customers: () => isFinance || isWork,
    invoices: () => isFinance,
    industry_records: () => isWork || role === "payroll",
    proposals: () => isWork || isFinance,
    people_records: (row) => {
      const { module = "", status = "" } = row;
      if (isHr || PUBLISHED[module] === status) return true;
      if (TEAM_MODULES.has(module) && reviews(row)) return true;
      if (!isOwn(row)) return false;
      return OWN_MODULES.has(module) || (OWN_WHEN_SHARED.has(module) && ["shared", "signed"].includes(status));
    },
    finance_records: (row) => isFinance || (role === "legal" && row.module === "contracts"),
    surveys: (row) => isHr || row.status === "open",
    // Each answer is kept under the login that sent it.
    survey_participation: (row) => row.id.endsWith(`:${userId}`),
    integrations: () => true,
    ai_role_rules: () => isAdmin || role === "it",
  };
  const limited = Object.fromEntries(
    Object.entries(data).map(([table, rows]) => [table, (rows as Row[]).filter(rules[table as HrTable])]),
  ) as unknown as HrData;
  // Managers write proposals, so they get the business details without the bank details.
  if (!isFinance) limited.billing_profiles = limited.billing_profiles.map(withoutBank);
  return limited;
}

const withoutBank = (profile: BillingProfile): BillingProfile => ({
  ...profile,
  bank_account_name: null,
  sort_code: null,
  account_number: null,
  footer_note: null,
  invoice_prefix: "INV-",
  next_invoice_number: 1,
});
