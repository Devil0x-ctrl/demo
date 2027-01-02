import type { HrData, HrTable } from "../hr/types";
import type { DemoRole } from "./people";

/** What the visitor has done so far, kept in their own browser. */
export interface DemoProgress {
  /** Pages opened, each with the person who opened it. */
  visited: string[];
  /** Records changed, as "table:id". */
  touched: string[];
}

export interface DemoTask {
  title: string;
  /** What to notice, in one line. */
  hint: string;
  href: string;
  /** Asks the chat this question. */
  ask?: string;
  isDone: (state: TourState) => boolean;
}

export interface TourState extends DemoProgress {
  /** Every sample record, before it is cut down for one person. */
  all: HrData;
}

export const HR_ROOT = "/dashboard/hr";
const page = (path: string) => `${HR_ROOT}${path}`;
export const visitKey = (role: DemoRole, path: string) => `${role}:${path}`;

const saw = (role: DemoRole, path: string) => (state: TourState) => state.visited.includes(visitKey(role, page(path)));
const changed = (table: HrTable, id: string) => (state: TourState) => state.touched.includes(`${table}:${id}`);
const isNew = (row: { id: string }) => !row.id.startsWith("demo-");

const SALARY_QUESTION = "How much would a 3% pay rise cost?";
const asked = (role: DemoRole) => (state: TourState) => state.visited.includes(visitKey(role, "ask"));
const ask = (role: DemoRole, hint: string): DemoTask => ({
  title: `Ask the AI: “${SALARY_QUESTION}”`,
  hint,
  href: HR_ROOT,
  ask: SALARY_QUESTION,
  isDone: asked(role),
});

/** The first thing worth opening in each kind of company, for the people who run its work. */
const INDUSTRY_TASKS: Record<string, { module?: string; path?: string; title: string; hint: string }> = {
  construction: {
    module: "projects",
    title: "Find the project HSE must be told about",
    hint: "The app works it out from the size and length of the job.",
  },
  lettings: {
    path: "/lettings",
    title: "See the whole agency on one page",
    hint: "Rent owed, repairs, safety dates and who is moving in.",
  },
  hr_services: {
    module: "client_accounts",
    title: "Find the client up for renewal",
    hint: "Hours used and renewal dates are kept for each client.",
  },
  charity: {
    module: "donations",
    title: "See donations from every platform",
    hint: "Gift Aid is worked out, and nothing is counted twice.",
  },
  general: {
    module: "stock",
    title: "Find the stock that is running low",
    hint: "It warns you when a count falls below your limit.",
  },
  business_consulting: {
    module: "engagements",
    title: "Find the project close to its hours",
    hint: "It warns you before the budget is used up.",
  },
  education: {
    module: "courses",
    title: "See how full the next course is",
    hint: "Bookings are counted against the places.",
  },
  healthcare: {
    module: "cover_requests",
    title: "Find the shift that needs a nurse",
    hint: "Some shifts need someone who is registered.",
  },
  legal_services: {
    module: "matters",
    title: "See what a new matter still needs",
    hint: "The checks each matter needs are listed for you.",
  },
};

function industryTask(role: DemoRole, industry: string | null): DemoTask[] {
  const task = industry ? INDUSTRY_TASKS[industry] : undefined;
  if (!task) return [];
  const path = task.path ?? `/work/${task.module}`;
  return [{ title: task.title, hint: task.hint, href: page(path), isDone: saw(role, path) }];
}

/** Short things to try as each person. Each ticks itself off. */
export function tasksFor(role: DemoRole, industry: string | null): DemoTask[] {
  const see = (path: string, title: string, hint: string): DemoTask => ({
    title,
    hint,
    href: page(path),
    isDone: saw(role, path),
  });
  const work = industryTask(role, industry);
  switch (role) {
    case "owner":
      return [
        see("/reports", "Check the company at a glance", "Headcount, hours, salaries, leave and invoices."),
        see("/workforce-plan", "Compare three hiring plans", "See what each one costs over the next year."),
        see("/access", "See who can open what", "Only owners and administrators can change this."),
        see("/ai-agents", "Read a reminder your AI agent wrote", "Nothing goes out until you press send."),
        see("/ai-settings", "Decide what AI may answer for each role", "You can take subjects away from any role."),
        ...work,
        ask(role, "You can see pay, so you get the cost."),
      ];
    case "hr_manager":
      return [
        {
          title: "Hire Tom Gallagher",
          hint: "One button turns the candidate into an employee.",
          href: page("/recruitment"),
          isDone: (state) => state.all.candidates.some((row) => row.id === "demo-candidate-4" && row.stage === "hired"),
        },
        {
          title: "Clear Marek to start on site",
          hint: "He starts in a few days and nobody has checked his right to work.",
          href: page("/cleared-to-work"),
          isDone: changed("people_records", "demo-contractor-2"),
        },
        {
          title: "Update Noah's right to work",
          hint: "His permission runs out in a few weeks.",
          href: page("/visa-status"),
          isDone: (state) =>
            state.touched.includes("right_to_work_checks:demo-rtw-2") ||
            state.all.right_to_work_checks.some((row) => isNew(row) && row.employee_id === "demo-employee-2"),
        },
        {
          title: "Answer a question from staff",
          hint: "Open it, edit it and write your answer.",
          href: page("/work/help_cases"),
          isDone: changed("people_records", "demo-case-hr-1"),
        },
        see("/talent-grid", "See who is ready for more", "Only HR and the CEO can open this."),
        ...work,
        ask(role, "HR can see pay rates, so you get the cost."),
      ];
    case "manager":
      return [
        {
          title: "Decide Daniel's holiday",
          hint: "You only see requests from your own team.",
          href: page("/leave"),
          isDone: (state) =>
            state.all.leave_requests.some((row) => row.id === "demo-leave-5" && row.status !== "pending"),
        },
        {
          title: "Publish next week's rota",
          hint: "Your team cannot see it until you do.",
          href: page("/rota"),
          isDone: (state) =>
            state.all.shifts.some((row) => row.id.startsWith("demo-shift-7-") && row.status === "published"),
        },
        {
          title: "Start a review for someone in your team",
          hint: "They cannot read it until you share it.",
          href: page("/work/reviews"),
          isDone: (state) => state.all.people_records.some((row) => row.module === "reviews" && isNew(row)),
        },
        ...work,
        ask(role, "Managers cannot see pay, so the answer is no."),
      ];
    case "payroll":
      return [
        {
          title: "Approve this week's hours",
          hint: "Approved hours feed straight into pay.",
          href: page("/attendance"),
          isDone: (state) =>
            state.all.timesheets.some((row) => /^demo-time-[1-4]-/.test(row.id) && row.status === "approved"),
        },
        {
          title: "Create a pay run",
          hint: "Check the figures before you approve it.",
          href: page("/payroll"),
          isDone: (state) => state.all.pay_runs.length > 0,
        },
        {
          title: "Pay back an approved expense",
          hint: "The person sees that it has been paid.",
          href: page("/expenses"),
          isDone: (state) => state.all.expenses.some((row) => row.status === "paid"),
        },
        {
          title: "Find the bill that came in twice",
          hint: "The same number and amount is spotted for you.",
          href: page("/work/bills"),
          isDone: saw(role, "/work/bills"),
        },
        {
          title: "Finish a draft invoice",
          hint: "VAT is worked out and the number is set for you.",
          href: page("/invoices"),
          isDone: (state) => state.all.invoices.some((row) => row.id === "demo-invoice-4" && row.status !== "draft"),
        },
        ask(role, "You can see pay, so you get the cost."),
      ];
    case "legal":
      return [
        {
          title: "Decide the contract that needs notice soon",
          hint: "The app counts back from the notice period.",
          href: page("/work/contracts/demo-contract-f-2"),
          isDone: changed("finance_records", "demo-contract-f-2"),
        },
        {
          title: "Renew the employers' liability insurance",
          hint: "The law says most employers must have it.",
          href: page("/company-records"),
          isDone: (state) =>
            state.touched.includes("company_records:demo-record-1") || state.all.company_records.some(isNew),
        },
        see("/ai-workspace/legal", "Open the legal helper", "It only reads contracts, licences and policies."),
        ask(role, "Legal cannot see pay, so the answer is no."),
      ];
    case "it":
      return [
        see("/ai-settings", "See the AI safety settings", "IT adds the key. The CEO decides what each role may ask."),
        {
          title: "Change the bank holiday region",
          hint: "A connected service, using the official dates.",
          href: page("/integrations"),
          isDone: changed("integrations", "demo-bank-holidays"),
        },
        see(
          "/integrations",
          "See which services can be connected",
          "IT runs the services but cannot open the records.",
        ),
        ask(role, "IT runs the AI but cannot use it to read pay."),
      ];
    default:
      return [
        {
          title: "Ask for a day off",
          hint: "Working days are counted for you.",
          href: page("/leave"),
          isDone: (state) =>
            state.all.leave_requests.some((row) => isNew(row) && row.employee_id === "demo-employee-2"),
        },
        {
          title: "Claim an expense",
          hint: "It goes to your manager first.",
          href: page("/expenses"),
          isDone: (state) => state.all.expenses.some((row) => isNew(row) && row.employee_id === "demo-employee-2"),
        },
        {
          title: "Ask HR a question",
          hint: "Only HR can read it. Your manager cannot.",
          href: page("/work/help_cases"),
          isDone: (state) => state.all.people_records.some((row) => row.module === "help_cases" && isNew(row)),
        },
        see("/policies", "Read the leave policy", "You only see policies that are published."),
        ask(role, "Employees cannot see other people's pay."),
      ];
  }
}

export interface JobStep {
  role: DemoRole;
  text: string;
  href: string;
  isDone: (state: TourState) => boolean;
}
export interface DemoJob {
  id: string;
  title: string;
  steps: JobStep[];
  /** Who never sees it, and why that matters. */
  hidden: string;
}

const NOAH = "demo-employee-2";
const newFor = <T extends { id: string; employee_id: string | null }>(rows: T[]) =>
  rows.filter((row) => isNew(row) && row.employee_id === NOAH);
const newHires = (state: TourState) => state.all.employees.filter(isNew).map((row) => row.id);

/** One piece of work, passed between people. The next step opens as soon as the last one is done. */
export const JOBS: readonly DemoJob[] = [
  {
    id: "leave",
    title: "A day off",
    hidden: "Payroll, legal and IT never see why someone is off.",
    steps: [
      {
        role: "employee",
        text: "Ask for a day off",
        href: page("/leave"),
        isDone: (state) => newFor(state.all.leave_requests).length > 0,
      },
      {
        role: "manager",
        text: "Approve or decline Noah's request",
        href: page("/leave"),
        isDone: (state) => newFor(state.all.leave_requests).some((row) => row.status !== "pending"),
      },
      {
        role: "employee",
        text: "See the answer and the days left",
        href: page("/leave"),
        isDone: (state) =>
          newFor(state.all.leave_requests).some((row) => row.status !== "pending") &&
          state.visited.includes("job:leave"),
      },
    ],
  },
  {
    id: "expense",
    title: "An expense claim",
    hidden: "Legal and IT never see this claim.",
    steps: [
      {
        role: "employee",
        text: "Claim something you paid for",
        href: page("/expenses"),
        isDone: (state) => newFor(state.all.expenses).length > 0,
      },
      {
        role: "manager",
        text: "Approve Noah's claim",
        href: page("/expenses"),
        isDone: (state) => newFor(state.all.expenses).some((row) => ["approved", "paid"].includes(row.status)),
      },
      {
        role: "payroll",
        text: "Pay it back",
        href: page("/expenses"),
        isDone: (state) => newFor(state.all.expenses).some((row) => row.status === "paid"),
      },
      {
        role: "owner",
        text: "See what expenses cost",
        href: page("/expenses"),
        isDone: (state) =>
          newFor(state.all.expenses).some((row) => row.status === "paid") && state.visited.includes("job:expense"),
      },
    ],
  },
  {
    id: "starter",
    title: "A new starter",
    hidden: "The manager sees the new person, but never what they are paid.",
    steps: [
      {
        role: "hr_manager",
        text: "Hire Tom Gallagher and choose James Wilson as his manager",
        href: page("/recruitment"),
        isDone: (state) =>
          state.all.employees.some((row) => isNew(row) && row.manager_employee_id === "demo-employee-6"),
      },
      {
        role: "payroll",
        text: "Set his pay",
        href: page("/pay-rates"),
        isDone: (state) => state.all.pay_rates.some((row) => newHires(state).includes(row.employee_id)),
      },
      {
        role: "manager",
        text: "Give him his first day checklist",
        href: page("/onboarding"),
        isDone: (state) => state.all.onboarding_tasks.some((row) => newHires(state).includes(row.employee_id)),
      },
    ],
  },
  {
    id: "contract",
    title: "A contract that is ending",
    hidden: "HR, managers, IT and employees cannot open contracts.",
    steps: [
      {
        role: "legal",
        text: "Change the card machine contract",
        href: page("/work/contracts/demo-contract-f-2"),
        isDone: changed("finance_records", "demo-contract-f-2"),
      },
      {
        role: "payroll",
        text: "See the change before the next bill",
        href: page("/work/contracts/demo-contract-f-2"),
        isDone: (state) =>
          changed("finance_records", "demo-contract-f-2")(state) &&
          saw("payroll", "/work/contracts/demo-contract-f-2")(state),
      },
      {
        role: "owner",
        text: "See every contract and its yearly cost",
        href: page("/work/contracts"),
        isDone: (state) =>
          changed("finance_records", "demo-contract-f-2")(state) && saw("owner", "/work/contracts")(state),
      },
    ],
  },
  {
    id: "question",
    title: "A private question to HR",
    hidden: "Noah's own manager cannot see that he asked.",
    steps: [
      {
        role: "employee",
        text: "Ask HR a question",
        href: page("/work/help_cases"),
        isDone: (state) => newFor(state.all.people_records).some((row) => row.module === "help_cases"),
      },
      {
        role: "hr_manager",
        text: "Open it, edit it and write an answer",
        href: page("/work/help_cases"),
        isDone: (state) =>
          newFor(state.all.people_records).some((row) => row.module === "help_cases" && Boolean(row.data.answer)),
      },
      {
        role: "employee",
        text: "Read the answer",
        href: page("/work/help_cases"),
        isDone: (state) =>
          newFor(state.all.people_records).some((row) => row.module === "help_cases" && Boolean(row.data.answer)) &&
          state.visited.includes("job:question"),
      },
    ],
  },
];

export const nextStep = (job: DemoJob, state: TourState) => job.steps.find((step) => !step.isDone(state)) ?? null;

/** The last step of some jobs is only to look. It counts once that person opens the page after the rest is done. */
export function jobsSeen(role: DemoRole, path: string, state: TourState): string[] {
  return JOBS.filter((job) => {
    const last = job.steps[job.steps.length - 1];
    return (
      last.role === role &&
      last.href === path &&
      !state.visited.includes(`job:${job.id}`) &&
      job.steps.slice(0, -1).every((step) => step.isDone(state))
    );
  }).map((job) => `job:${job.id}`);
}

/** Pages worth trying to open, to see the lock work. */
export const LOCKED_EXAMPLES: Record<DemoRole, { title: string; href: string }[]> = {
  owner: [],
  hr_manager: [
    { title: "Pay runs", href: page("/payroll") },
    { title: "Contracts", href: page("/work/contracts") },
  ],
  manager: [
    { title: "Pay rates", href: page("/pay-rates") },
    { title: "Candidates", href: page("/recruitment") },
  ],
  payroll: [
    { title: "Candidates", href: page("/recruitment") },
    { title: "Talent grid", href: page("/talent-grid") },
  ],
  legal: [
    { title: "Pay runs", href: page("/payroll") },
    { title: "Right to work", href: page("/visa-status") },
  ],
  it: [
    { title: "Pay rates", href: page("/pay-rates") },
    { title: "Contracts", href: page("/work/contracts") },
  ],
  employee: [
    { title: "Reports", href: page("/reports") },
    { title: "Pay runs", href: page("/payroll") },
  ],
};
