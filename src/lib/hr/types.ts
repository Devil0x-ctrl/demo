export type OrgRole = "owner" | "admin" | "hr_manager" | "manager" | "payroll" | "employee";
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
];

export function emptyHrData(): HrData {
  return Object.fromEntries(HR_TABLES.map((table) => [table, []])) as unknown as HrData;
}
