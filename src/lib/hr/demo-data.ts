import { demoUserId, findPersona, PERSONAS } from "../demo/people";
import { DEMO_EMAIL } from "../demo-account";
import { createDemoPeople } from "./demo-people";
import { createDemoWork } from "./demo-work";
import { addDays, startOfWeek, todayKey, ukTimestamp, weekdayOf } from "./format";
import { calculateInvoice, formatInvoiceNumber } from "./invoice";
import { countWorkingDays } from "./metrics";
import type {
  Customer,
  Employee,
  HrData,
  Invoice,
  InvoiceDraft,
  InvoiceLine,
  InvoiceSeller,
  PayRate,
  Shift,
  Timesheet,
  Workspace,
} from "./types";

export const DEMO_WORKSPACE: Workspace = {
  mode: "demo",
  organisation: {
    id: "demo-organisation",
    name: "Northstar Group Ltd",
    legal_name: "Northstar Group Limited",
    company_number: null,
    industry: "construction",
    employee_band: "11-50",
  },
  role: "owner",
  user: { id: demoUserId("owner"), name: findPersona("owner").name, email: DEMO_EMAIL },
};

type Person = [
  first: string,
  last: string,
  title: string,
  department: string,
  daysEmployed: number,
  annualSalary: number | null,
  hourlyRate: number | null,
];

const PEOPLE: Person[] = [
  ["Amelia", "Carter", "People Operations Manager", "People", 1460, 46500, null],
  ["Noah", "Williams", "Bricklayer", "Construction", 820, null, 13.6],
  ["Olivia", "Patel", "Lettings Negotiator", "Lettings", 610, null, 12.9],
  ["George", "Thompson", "Finance Officer", "Finance", 1100, 34800, null],
  ["Mia", "Evans", "Finance Assistant", "Finance", 400, 27500, null],
  ["James", "Wilson", "Site Manager", "Construction", 1900, 36200, null],
  ["Priya", "Shah", "Lettings Manager", "Lettings", 1320, 38900, null],
  ["Daniel", "Hughes", "Electrician", "Construction", 165, null, 14.1],
  ["Sofia", "Rossi", "Property Assistant", "Lettings", 96, null, 12.9],
  ["Ethan", "Clarke", "Carpenter", "Construction", 48, null, 13.6],
  ["Grace", "Okafor", "Recruitment Adviser", "People", 260, 31400, null],
  ["Leo", "Bennett", "Trainee Bricklayer", "Construction", 12, null, 13.6],
];

/** Head office. Added after the rest of the team, so every other record keeps its person. */
const HEAD_OFFICE: Person[] = [
  ["Rachel", "Stone", "Chief Executive", "Management", 2600, 72000, null],
  ["Omar", "Haddad", "Legal Counsel", "Management", 900, 54000, null],
  ["Chloe", "Reed", "IT Manager", "Management", 700, 48000, null],
];

const employeeId = (index: number) => `demo-employee-${index + 1}`;
const loginOf = (id: string) => {
  const persona = PERSONAS.find((person) => person.employeeId === id);
  return persona ? demoUserId(persona.role) : null;
};

const seller: InvoiceSeller = {
  business_name: "Northstar Group Ltd",
  address: "12 Station Street\nLondon\nN1 0AA",
  email: "accounts@northstar.example",
  phone: "020 7946 0000",
  company_number: null,
  vat_number: "GB999999973",
  bank_account_name: "Northstar Group Ltd",
  sort_code: "00-00-00",
  account_number: "00000000",
  footer_note: "Thank you for your business.",
};

const customers: Customer[] = [
  {
    id: "demo-customer-1",
    name: "Harbour Homes Ltd",
    contact_name: "Dana Reid",
    email: "accounts@harbourhomes.example",
    address: "4 Quay Road\nBristol\nBS1 0AA",
    vat_number: "GB888888882",
  },
  {
    id: "demo-customer-2",
    name: "Greenfield Community Trust",
    contact_name: null,
    email: "office@greenfield.example",
    address: "The Old School\nLeeds\nLS1 0AA",
    vat_number: null,
  },
];

const line = (description: string, quantity: number, unitPrice: number, isLabour: boolean): InvoiceLine => ({
  description,
  quantity,
  unit_price: unitPrice,
  vat_rate: 20,
  is_labour: isLabour,
});

/** Made-up records dated around today, so the demo never looks out of date. */
export function createDemoData(): HrData {
  const today = todayKey();
  const week = startOfWeek(today);
  const managers: Record<string, number> = { People: 0, Finance: 3, Construction: 5, Lettings: 6 };

  const employees: Employee[] = PEOPLE.map(([first, last, title, department, daysEmployed], index) => ({
    id: employeeId(index),
    linked_user_id: loginOf(employeeId(index)),
    employee_number: `EMP-${String(index + 1).padStart(3, "0")}`,
    first_name: first,
    last_name: last,
    work_email: `${first}.${last}@northstar.example`.toLowerCase(),
    phone: null,
    start_date: addDays(today, -daysEmployed),
    end_date: null,
    department,
    job_title: title,
    location:
      department === "Construction"
        ? "Church Lane site"
        : department === "Lettings"
          ? "Lettings office"
          : "Head office",
    employment_status: daysEmployed < 180 ? "probation" : "active",
    manager_employee_id: employeeId(managers[department] === index ? 13 : managers[department]),
    card_needed: department === "Construction" ? ("yes" as const) : ("no" as const),
    card_expires: department === "Construction" ? addDays(today, 240 + index * 70) : null,
  }));
  employees.push({
    ...employees[1],
    id: "demo-employee-13",
    linked_user_id: null,
    employee_number: "EMP-013",
    first_name: "Harry",
    last_name: "Lewis",
    work_email: "harry.lewis@northstar.example",
    start_date: addDays(today, -700),
    end_date: addDays(today, -52),
    employment_status: "terminated",
  });
  HEAD_OFFICE.forEach(([first, last, title, department, daysEmployed], index) => {
    const id = employeeId(13 + index);
    employees.push({
      ...employees[0],
      id,
      linked_user_id: loginOf(id),
      employee_number: `EMP-${String(14 + index).padStart(3, "0")}`,
      first_name: first,
      last_name: last,
      work_email: `${first}.${last}@northstar.example`.toLowerCase(),
      start_date: addDays(today, -daysEmployed),
      department,
      job_title: title,
      manager_employee_id: index === 0 ? null : employeeId(13),
    });
  });

  const payRates: PayRate[] = PEOPLE.map(([, , , , daysEmployed, annual, hourly], index) => ({
    id: `demo-rate-${index + 1}`,
    employee_id: employeeId(index),
    effective_from: addDays(today, -daysEmployed),
    effective_to: null,
    annual_salary: annual,
    hourly_rate: hourly,
    pay_frequency: "monthly" as const,
  }));
  HEAD_OFFICE.forEach(([, , , , daysEmployed, annual], index) => {
    payRates.push({
      ...payRates[0],
      id: `demo-rate-${14 + index}`,
      employee_id: employeeId(13 + index),
      effective_from: addDays(today, -daysEmployed),
      annual_salary: annual,
    });
  });

  const shiftPeople = [1, 2, 5, 7, 8, 9];
  const shifts: Shift[] = [0, 7].flatMap((offset) =>
    shiftPeople.flatMap((person, position) =>
      [0, 1, 2, 3, 4]
        .filter((day) => (day + position) % 3 !== 0)
        .map((day) => {
          const date = addDays(week, offset + day);
          const isLettings = PEOPLE[person][3] === "Lettings";
          return {
            id: `demo-shift-${offset}-${person}-${day}`,
            employee_id: employeeId(person),
            starts_at: ukTimestamp(date, isLettings ? "10:00" : "08:00"),
            ends_at: ukTimestamp(date, isLettings ? "18:00" : "16:00"),
            unpaid_break_minutes: 30,
            location: isLettings ? "Lettings office" : "Church Lane site",
            role_title: isLettings ? "Viewings" : "Site work",
            status: offset === 0 ? ("published" as const) : ("draft" as const),
          };
        }),
    ),
  );

  // Someone may open the demo on a Sunday, so there are always a few people working today.
  if ([0, 6].includes(weekdayOf(today))) {
    for (const person of [5, 1, 2]) {
      shifts.push({
        ...(shifts.find((shift) => shift.employee_id === employeeId(person)) ?? shifts[0]),
        id: `demo-shift-today-${person}`,
        starts_at: ukTimestamp(today, "09:00"),
        ends_at: ukTimestamp(today, "14:00"),
        status: "published",
      });
    }
  }

  const timesheets: Timesheet[] = [];
  for (let back = 45; back >= 1; back -= 1) {
    const date = addDays(today, -back);
    if ([0, 6].includes(weekdayOf(date))) continue;
    shiftPeople.forEach((person, position) => {
      if (back > PEOPLE[person][4] || (back + position) % 3 === 0 || (back * 5 + position * 4) % 11 === 0) return;
      timesheets.push({
        id: `demo-time-${back}-${person}`,
        employee_id: employeeId(person),
        work_date: date,
        clock_in: ukTimestamp(date, "08:00"),
        // Real weeks are never identical.
        clock_out: ukTimestamp(date, ["16:00", "16:30", "17:15", "15:30", "18:00"][(back * 7 + position * 3) % 5]),
        break_minutes: 30,
        task: PEOPLE[person][3] === "Lettings" ? "Viewings" : "Site work",
        status: back <= 4 ? "submitted" : "approved",
        review_note: null,
      });
    });
  }

  const leave = (
    id: number,
    person: number,
    type: string,
    from: number,
    to: number,
    status: "pending" | "approved",
    reason: string,
  ) => ({
    id: `demo-leave-${id}`,
    employee_id: employeeId(person),
    leave_type_id: type,
    starts_on: addDays(today, from),
    ends_on: addDays(today, to),
    // Weekends are not counted, the same as when someone asks for leave. Leave only at a weekend counts as it is.
    requested_days: countWorkingDays(addDays(today, from), addDays(today, to)) || to - from + 1,
    reason,
    status,
    review_note: null,
  });
  /** How many days away the Monday after next is. */
  const mondayAfterNext = 14 - ((weekdayOf(today) + 6) % 7);
  const goal = (id: number, person: number, title: string, due: number, progress: number) => ({
    id: `demo-goal-${id}`,
    employee_id: employeeId(person),
    title,
    due_on: addDays(today, due),
    progress,
    status: progress === 0 ? ("not_started" as const) : ("in_progress" as const),
    notes: null,
  });
  const candidate = (id: number, first: string, last: string, role: string, stage: string, source: string) => ({
    id: `demo-candidate-${id}`,
    first_name: first,
    last_name: last,
    email: `${first}.${last}@mail.example`.toLowerCase(),
    phone: null,
    role_title: role,
    stage,
    source,
    notes: null,
  });
  const task = (id: number, title: string, due: number, done: boolean) => ({
    id: `demo-task-${id}`,
    employee_id: employeeId(11),
    phase: "onboarding" as const,
    title,
    due_on: addDays(today, due),
    completed_at: done ? ukTimestamp(addDays(today, -10), "10:00") : null,
  });
  const permissions = [
    ["British / Irish", null],
    ["Graduate", 42],
    ["Student", 210],
    ["Skilled Worker", 370],
    ["Settled status", null],
    ["British / Irish", null],
    ["British / Irish", null],
    ["Pre-settled status", 480],
    ["Settled status", null],
    ["British / Irish", null],
    ["British / Irish", null],
    ["British / Irish", null],
  ] as const;

  const rightToWork = [...permissions, ...HEAD_OFFICE.map(() => ["British / Irish", null] as const)].map(
    ([permission, expiry], index) => {
      // The former employee sits between the team and head office.
      const position = index < PEOPLE.length ? index : index + 1;
      return {
        id: `demo-rtw-${position + 1}`,
        employee_id: employeeId(position),
        permission,
        checked_on: employees[position].start_date,
        expires_on: expiry === null ? null : addDays(today, expiry),
        notes: null,
      };
    },
  );

  const invoice = (
    id: number,
    customerId: string,
    issued: number,
    status: Invoice["status"],
    lines: InvoiceLine[],
    options: Partial<InvoiceDraft> = {},
  ): Invoice => {
    const draft: InvoiceDraft = {
      customer_id: customerId,
      issue_date: addDays(today, issued),
      supply_date: addDays(today, issued),
      due_date: addDays(today, issued + 30),
      reference: null,
      notes: null,
      vat_treatment: "standard",
      cis_rate: 0,
      lines,
      ...options,
    };
    const totals = calculateInvoice(draft);
    const customer = customers.find((row) => row.id === customerId);
    const { id: _customer, ...buyer } = customer ?? customers[0];
    return {
      ...draft,
      ...totals,
      id: `demo-invoice-${id}`,
      number: status === "draft" ? null : formatInvoiceNumber("INV-", id),
      status,
      amount_paid: status === "paid" ? totals.total : 0,
      seller: status === "draft" ? null : seller,
      buyer: status === "draft" ? null : buyer,
      public_token: null,
      last_sent_at: null,
    };
  };

  const {
    bank_account_name: _name,
    sort_code: _code,
    account_number: _number,
    footer_note: _note,
    ...proposalSeller
  } = seller;
  const work = createDemoWork(today, proposalSeller);

  return {
    employees,
    shifts,
    timesheets,
    leave_types: [
      { id: "annual", name: "Annual leave", is_paid: true, annual_allowance_days: 28 },
      { id: "sick", name: "Sick leave", is_paid: true, annual_allowance_days: null },
      { id: "unpaid", name: "Unpaid leave", is_paid: false, annual_allowance_days: null },
      { id: "family", name: "Family / dependant", is_paid: false, annual_allowance_days: null },
    ],
    leave_requests: [
      leave(1, 2, "annual", 3, 4, "pending", "Family plans"),
      leave(2, 1, "annual", -8, -8, "approved", "Appointment"),
      leave(3, 6, "annual", -1, 3, "approved", "Holiday"),
      leave(4, 0, "sick", -44, -43, "approved", "Unwell"),
      leave(5, 7, "annual", mondayAfterNext, mondayAfterNext + 4, "pending", "Holiday"),
      leave(6, 3, "annual", -30, -26, "approved", "Holiday"),
      leave(7, 5, "annual", -128, -119, "approved", "Summer holiday"),
      leave(8, 0, "annual", -100, -97, "approved", "Long weekend"),
      leave(9, 4, "sick", -72, -71, "approved", "Unwell"),
      leave(10, 6, "annual", -66, -63, "approved", "Family visit"),
    ],
    pay_rates: payRates,
    pay_runs: [],
    pay_run_items: [],
    employee_documents: [
      // Everyone has a contract except the newest starter, so there is one thing left to fix.
      ...employees
        .filter((person) => person.id !== employeeId(11) && person.employment_status !== "terminated")
        .map((person) => ["Employment contract", "Contract", Number(person.id.split("-").at(-1)) - 1, null]),
      ["Right to work check", "Compliance", 1, 42],
      ["Signed handbook acknowledgement", "Policy", 3, null],
      ["Site safety card", "Compliance", 5, 25],
    ].map(([title, category, person, expiry], index) => ({
      id: `demo-document-${index + 1}`,
      employee_id: employeeId(Number(person)),
      title: String(title),
      category: String(category),
      storage_path: "",
      expires_on: expiry === null ? null : addDays(today, Number(expiry)),
      created_at: ukTimestamp(addDays(today, -60 - index), "09:00"),
    })),
    candidates: [
      candidate(1, "Ruby", "Marsh", "Lettings Negotiator", "applied", "Indeed"),
      candidate(2, "Omar", "Farouk", "Bricklayer", "interview", "Referral"),
      candidate(3, "Chloe", "Dixon", "Finance Assistant", "screening", "LinkedIn"),
      candidate(4, "Tom", "Gallagher", "Electrician", "offer", "Company website"),
    ],
    expenses: [
      {
        id: "demo-expense-1",
        employee_id: employeeId(7),
        spent_on: addDays(today, -3),
        category: "Travel",
        description: "Parking at Church Lane site",
        amount: 14.5,
        status: "submitted",
        review_note: null,
      },
      {
        id: "demo-expense-2",
        employee_id: employeeId(10),
        spent_on: addDays(today, -9),
        category: "Recruitment",
        description: "Careers fair stand materials",
        amount: 86.2,
        status: "approved",
        review_note: null,
      },
      {
        id: "demo-expense-3",
        employee_id: employeeId(2),
        spent_on: addDays(today, -2),
        category: "Travel",
        description: "Mileage for three viewings",
        amount: 21.6,
        status: "submitted",
        review_note: null,
      },
      {
        id: "demo-expense-4",
        employee_id: employeeId(5),
        spent_on: addDays(today, -5),
        category: "Equipment",
        description: "Replacement drill bits",
        amount: 38.95,
        status: "submitted",
        review_note: null,
      },
    ],
    onboarding_tasks: [
      task(1, "Issue and sign employment contract", -12, true),
      task(2, "Verify right-to-work documents", -12, false),
      task(3, "Set up payroll and pension information", -5, true),
      task(4, "Complete role-specific training", 6, false),
      task(5, "Schedule 30-day check-in", 18, false),
    ],
    performance_goals: [
      goal(1, 0, "Launch the quarterly people report", 36, 60),
      goal(2, 1, "Complete health and safety refresher", 20, 0),
      goal(3, 6, "Cut the time homes stand empty", 60, 35),
    ],
    right_to_work_checks: rightToWork,
    benefits: [
      {
        id: "demo-benefit-1",
        name: "Workplace pension",
        category: "Pension",
        provider: null,
        eligibility: "Eligible employees",
        monthly_cost: null,
        is_active: true,
      },
      {
        id: "demo-benefit-2",
        name: "Employee assistance programme",
        category: "Wellbeing",
        provider: null,
        eligibility: "All employees",
        monthly_cost: 95,
        is_active: true,
      },
    ],
    policies: [
      {
        id: "demo-policy-1",
        title: "Annual leave policy",
        category: "Leave",
        version: "1.0",
        body: "Request annual leave through the HR workspace. Your manager will review it and record a decision.",
        effective_from: addDays(today, -200),
        status: "published",
      },
    ],
    company_records: [
      {
        id: "demo-record-1",
        name: "Employers' liability insurance",
        provider: "Fairview Insurance",
        reference: "EL-0001",
        expires_on: addDays(today, 40),
        notes: null,
      },
    ],
    billing_profiles: [
      {
        ...seller,
        id: "demo-billing",
        payment_terms_days: 30,
        invoice_prefix: "INV-",
        next_invoice_number: 4,
        next_proposal_number: 2,
      },
    ],
    customers: [...customers, ...work.customers],
    industry_records: work.industry_records,
    proposals: work.proposals,
    ...createDemoPeople(today, employeeId),
    integrations: [{ id: "demo-bank-holidays", kind: "bank_holidays", settings: { region: "england-and-wales" } }],
    ai_role_rules: [],
    invoices: [
      invoice(4, "demo-customer-2", 0, "draft", [line("Garden clearance", 1, 480, true)]),
      invoice(
        3,
        "demo-customer-1",
        -6,
        "issued",
        [line("Site labour, 5 days", 5, 240, true), line("Timber and fixings", 1, 318.4, false)],
        { vat_treatment: "reverse_charge", cis_rate: 20, reference: "PO-1182" },
      ),
      invoice(2, "demo-customer-2", -44, "issued", [line("Fence repairs", 3, 65, true)]),
      invoice(1, "demo-customer-1", -70, "paid", [line("Scaffold hire, 4 weeks", 4, 95.5, false)]),
    ],
  };
}
