export type OrgRole = "owner" | "admin" | "hr_manager" | "manager" | "payroll" | "legal" | "it" | "employee";
export type EmploymentStatus = "active" | "probation" | "notice_period" | "leave_of_absence" | "terminated";
export type PayFrequency = "weekly" | "fortnightly" | "four_weekly" | "monthly";
export type LeaveStatus = "pending" | "approved" | "declined" | "cancelled";
export type TimesheetStatus = "draft" | "submitted" | "approved" | "rejected";
export type ShiftStatus = "draft" | "published" | "cancelled";
export type PayRunStatus = "draft" | "review" | "approved" | "exported" | "cancelled";
export type ExpenseStatus = "submitted" | "approved" | "rejected" | "paid";
export type GoalStatus = "not_started" | "in_progress" | "completed" | "cancelled";

interface BaseRow {
  id: string;
}

export interface Employee extends BaseRow {
  linked_user_id: string | null;
  employee_number: string;
  first_name: string;
  last_name: string;
  work_email: string | null;
  phone: string | null;
  start_date: string;
  end_date: string | null;
  department: string | null;
  job_title: string;
  location: string | null;
  employment_status: EmploymentStatus;
  manager_employee_id: string | null;
  /** Whether the job needs a skills card, such as CSCS. Missing until someone answers. */
  card_needed?: "yes" | "no" | null;
  card_expires?: string | null;
}

export interface Shift extends BaseRow {
  employee_id: string;
  starts_at: string;
  ends_at: string;
  unpaid_break_minutes: number;
  location: string | null;
  role_title: string | null;
  status: ShiftStatus;
}

export interface Timesheet extends BaseRow {
  employee_id: string;
  work_date: string;
  clock_in: string | null;
  clock_out: string | null;
  break_minutes: number;
  task: string | null;
  status: TimesheetStatus;
  review_note: string | null;
}

export interface LeaveType extends BaseRow {
  name: string;
  is_paid: boolean;
  annual_allowance_days: number | null;
}

export interface LeaveRequest extends BaseRow {
  employee_id: string;
  leave_type_id: string;
  starts_on: string;
  ends_on: string;
  requested_days: number;
  reason: string | null;
  status: LeaveStatus;
  review_note: string | null;
}

export interface PayRate extends BaseRow {
  employee_id: string;
  effective_from: string;
  effective_to: string | null;
  hourly_rate: number | null;
  annual_salary: number | null;
  pay_frequency: PayFrequency;
}

export interface PayRun extends BaseRow {
  period_start: string;
  period_end: string;
  pay_date: string;
  status: PayRunStatus;
  notes: string | null;
}

export interface PayRunItem extends BaseRow {
  pay_run_id: string;
  employee_id: string;
  gross_pay: number;
  notes: string | null;
}

export interface EmployeeDocument extends BaseRow {
  employee_id: string;
  title: string;
  category: string;
  storage_path: string;
  expires_on: string | null;
  created_at: string;
}

export interface Candidate extends BaseRow {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  role_title: string;
  stage: string;
  source: string | null;
  notes: string | null;
}

export interface Expense extends BaseRow {
  employee_id: string;
  spent_on: string;
  category: string;
  description: string;
  amount: number;
  status: ExpenseStatus;
  review_note: string | null;
}

export interface OnboardingTask extends BaseRow {
  employee_id: string;
  phase: "onboarding" | "offboarding";
  title: string;
  due_on: string | null;
  completed_at: string | null;
}

export interface PerformanceGoal extends BaseRow {
  employee_id: string;
  title: string;
  due_on: string | null;
  progress: number;
  status: GoalStatus;
  notes: string | null;
}

export interface RightToWorkCheck extends BaseRow {
  employee_id: string;
  permission: string;
  checked_on: string | null;
  expires_on: string | null;
  notes: string | null;
}

export interface Benefit extends BaseRow {
  name: string;
  category: string;
  provider: string | null;
  eligibility: string | null;
  monthly_cost: number | null;
  is_active: boolean;
}

export interface Policy extends BaseRow {
  title: string;
  category: string;
  version: string;
  body: string;
  effective_from: string | null;
  status: "draft" | "published" | "archived";
}

/** A licence, membership or insurance policy the company itself holds. */
export interface CompanyRecord extends BaseRow {
  name: string;
  provider: string | null;
  reference: string | null;
  expires_on: string | null;
  notes: string | null;
}

export interface BillingProfile extends BaseRow {
  business_name: string;
  address: string;
  email: string;
  phone: string | null;
  company_number: string | null;
  vat_number: string | null;
  bank_account_name: string | null;
  sort_code: string | null;
  account_number: string | null;
  payment_terms_days: number;
  invoice_prefix: string;
  next_invoice_number: number;
  next_proposal_number?: number;
  footer_note: string | null;
  /** A small PNG or JPG. Missing until the database has been updated. */
  logo?: string | null;
  /** How invoices look. Missing until the database has been updated. */
  invoice_design?: string | null;
  invoice_colour?: string | null;
}

export interface Customer extends BaseRow {
  name: string;
  contact_name: string | null;
  email: string | null;
  address: string;
  vat_number: string | null;
}

export type InvoiceStatus = "draft" | "issued" | "paid" | "void";
export type VatTreatment = "none" | "standard" | "reverse_charge";

export interface InvoiceLine {
  description: string;
  quantity: number;
  unit_price: number;
  vat_rate: number;
  is_labour: boolean;
}

export type InvoiceSeller = Omit<
  BillingProfile,
  | "id"
  | "logo"
  | "invoice_design"
  | "invoice_colour"
  | "payment_terms_days"
  | "invoice_prefix"
  | "next_invoice_number"
  | "next_proposal_number"
>;
export type InvoiceBuyer = Omit<Customer, "id">;

/** The parts of a draft a person can write. */
export interface InvoiceDraft {
  customer_id: string;
  issue_date: string;
  supply_date: string;
  due_date: string;
  reference: string | null;
  notes: string | null;
  vat_treatment: VatTreatment;
  cis_rate: number;
  lines: InvoiceLine[];
}

export interface InvoiceTotals {
  net: number;
  vat: number;
  reverse_charge_vat: number;
  cis_deduction: number;
  total: number;
}

export interface Invoice extends BaseRow, InvoiceDraft, InvoiceTotals {
  number: string | null;
  status: InvoiceStatus;
  amount_paid: number;
  seller: InvoiceSeller | null;
  buyer: InvoiceBuyer | null;
  public_token: string | null;
  last_sent_at: string | null;
}

export type WorkValues = Record<string, string | number | null>;

/** A property, project, donation and so on. The fields for each kind are defined in `work/`. */
export interface IndustryRecord extends BaseRow {
  module: string;
  title: string;
  status: string;
  customer_id: string | null;
  parent_id: string | null;
  data: WorkValues;
  /** The gift's own number on the platform it came from, so it is only ever stored once. */
  external_ref?: string | null;
  payment_ref?: string | null;
}

/** Reviews, skills, training, equipment and other records about people. */
export interface PeopleRecord extends BaseRow {
  module: string;
  title: string;
  status: string;
  employee_id: string | null;
  parent_id: string | null;
  data: WorkValues;
}

/** Bills, budgets, contracts and other spending. */
export type FinanceRecord = Omit<PeopleRecord, "employee_id">;

export type WorkTable = "industry_records" | "people_records" | "finance_records";

/** The shape every work record shares, whichever table it is kept in. */
export interface WorkRecord extends FinanceRecord {
  customer_id?: string | null;
  employee_id?: string | null;
}

export interface Survey extends BaseRow {
  title: string;
  questions: string[];
  status: "draft" | "open" | "closed";
  closes_on: string;
}

/** Which surveys the signed-in person has answered. Never what they said. */
export interface SurveyParticipation extends BaseRow {
  survey_id: string;
}

export interface SurveyResults {
  answered: number;
  averages: number[] | null;
  enps: number | null;
  comments: string[] | null;
}

export interface Integration extends BaseRow {
  kind: "slack" | "teams" | "companies_house" | "bank_holidays" | "downloads" | "donorbox" | "stripe" | "resend";
  settings: WorkValues;
}

/** The company's choice of what one role may ask the AI. It can only narrow what the app allows. */
export interface AiRoleRule extends BaseRow {
  role: OrgRole;
  enabled: boolean;
  topics: string[];
  daily_limit: number;
}

export type ProposalStatus = "draft" | "sent" | "accepted" | "declined" | "withdrawn";

/** The parts of a draft proposal a person can write. */
export interface ProposalDraft {
  customer_id: string;
  record_id: string | null;
  template: string;
  title: string;
  valid_until: string;
  introduction: string;
  scope: string[];
  exclusions: string[];
  terms: string;
  vat_treatment: VatTreatment;
  lines: InvoiceLine[];
}

export type ProposalSeller = Pick<
  BillingProfile,
  "business_name" | "address" | "email" | "phone" | "company_number" | "vat_number"
>;

export interface Proposal extends BaseRow, ProposalDraft, Omit<InvoiceTotals, "cis_deduction"> {
  number: string | null;
  status: ProposalStatus;
  /** How much has been turned into invoices so far. */
  invoiced_percent: number;
  seller: ProposalSeller | null;
  buyer: InvoiceBuyer | null;
  public_token: string | null;
  sent_at: string | null;
  last_sent_at: string | null;
  responded_at: string | null;
  responded_by: string | null;
}

export type PublicProposal = Omit<
  Proposal,
  "id" | "customer_id" | "record_id" | "template" | "public_token" | "last_sent_at" | "invoiced_percent"
>;

/** What a customer sees through their private link. */
export type PublicInvoice = Omit<Invoice, "id" | "customer_id" | "public_token" | "last_sent_at">;

export interface HrTables {
  employees: Employee;
  shifts: Shift;
  timesheets: Timesheet;
  leave_types: LeaveType;
  leave_requests: LeaveRequest;
  pay_rates: PayRate;
  pay_runs: PayRun;
  pay_run_items: PayRunItem;
  employee_documents: EmployeeDocument;
  candidates: Candidate;
  expenses: Expense;
  onboarding_tasks: OnboardingTask;
  performance_goals: PerformanceGoal;
  right_to_work_checks: RightToWorkCheck;
  benefits: Benefit;
  policies: Policy;
  company_records: CompanyRecord;
  billing_profiles: BillingProfile;
  customers: Customer;
  invoices: Invoice;
  industry_records: IndustryRecord;
  proposals: Proposal;
  people_records: PeopleRecord;
  finance_records: FinanceRecord;
  surveys: Survey;
  survey_participation: SurveyParticipation;
  integrations: Integration;
  ai_role_rules: AiRoleRule;
}

export type HrTable = keyof HrTables;
export type HrData = { [K in HrTable]: HrTables[K][] };
export type NewRow<K extends HrTable> = Omit<HrTables[K], "id">;

export interface Organisation {
  id: string;
  name: string;
  legal_name: string | null;
  company_number: string | null;
  industry: string | null;
  employee_band: string | null;
}

export interface Workspace {
  mode: "demo" | "live";
  organisation: Organisation;
  role: OrgRole;
  user: { id: string; name: string; email: string };
}

export const HR_TABLES: readonly HrTable[] = [
  "employees",
  "shifts",
  "timesheets",
  "leave_types",
  "leave_requests",
  "pay_rates",
  "pay_runs",
  "pay_run_items",
  "employee_documents",
  "candidates",
  "expenses",
  "onboarding_tasks",
  "performance_goals",
  "right_to_work_checks",
  "benefits",
  "policies",
  "company_records",
  "billing_profiles",
  "customers",
  "invoices",
  "industry_records",
  "proposals",
  "people_records",
  "finance_records",
  "surveys",
  "survey_participation",
  "integrations",
  "ai_role_rules",
];

export function emptyHrData(): HrData {
  return Object.fromEntries(HR_TABLES.map((table) => [table, []])) as unknown as HrData;
}
