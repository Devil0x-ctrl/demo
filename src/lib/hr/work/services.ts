import {
  Boxes,
  BriefcaseBusiness,
  CalendarClock,
  ClipboardCheck,
  FileSignature,
  FolderOpen,
  GraduationCap,
  Handshake,
  Scale,
  Sparkles,
  Stethoscope,
  Ticket,
  UserSearch,
} from "lucide-react";

import { daysBetween, formatMoney } from "../format";
import type { WorkValues } from "../types";
import { dateCheck, is, num, options, repeatCheck, roundPounds, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const NOTES = { name: "notes", label: "Notes", type: "textarea" } as const;

export const LEADS: WorkModule = {
  id: "leads",
  title: "New enquiries",
  one: "enquiry",
  description: "People who might buy from you, and when to get back to them.",
  icon: Sparkles,
  titleLabel: "Who is it?",
  kindQuestion: "How did they find you?",
  kinds: options(
    ["referral", "Recommended by someone"],
    ["website", "Website or search"],
    ["social", "Social media"],
    ["repeat", "Used us before"],
    ["other", "Another way"],
  ),
  customerLabel: "Customer",
  fields: [
    { name: "need", label: "What do they need?", type: "textarea", required: true },
    { name: "value", label: "Likely value (£)", type: "money", list: true },
    { name: "contact", label: "Phone or email" },
    { name: "follow_up", label: "Get back to them on", type: "date", list: true },
    { name: "referred_by", label: "Who recommended you?", when: is("kind", "referral") },
    { name: "lost_reason", label: "If you lost it, why?" },
  ],
  statuses: [
    { value: "new", label: "New" },
    { value: "contacted", label: "Contacted" },
    { value: "quoted", label: "Proposal sent" },
    { value: "won", label: "Won", tone: "good", closed: true },
    { value: "lost", label: "Lost", tone: "bad", closed: true },
  ],
  checks: (record, today) =>
    record.data.follow_up
      ? [dateCheck("Follow-up", text(record.data.follow_up), today)]
      : [{ level: "soon", title: "No follow-up date", detail: "Set one so the enquiry is not forgotten." }],
  total: { label: "Possible work", value: (values) => num(values.value) },
  steps: [
    "Add each enquiry as it comes in.",
    "Set a date to get back to them.",
    "Send a proposal, then mark it won or lost.",
  ],
};

const JOBS: WorkModule = {
  id: "jobs",
  title: "Jobs & orders",
  one: "job",
  description: "Everything you have promised a customer, and when it is due.",
  icon: BriefcaseBusiness,
  titleLabel: "What are you doing?",
  kindQuestion: "What kind of job is it?",
  kinds: options(
    ["one_off", "One-off job"],
    ["booking", "Booking", "A set date and time"],
    ["order", "Product order", "Goods to deliver or collect"],
    ["repeat", "Repeat service", "Every week, month or year"],
  ),
  customerLabel: "Customer",
  fields: [
    { name: "price", label: "Price before VAT (£)", type: "money", list: true },
    { name: "due", label: "Due date", type: "date", required: true, list: true },
    { name: "time", label: "Time", type: "time", when: is("kind", "booking"), required: true },
    { name: "assigned_to", label: "Who is doing it?", list: true, when: is("kind", "one_off", "booking", "repeat") },
    { name: "quantity", label: "Quantity", type: "number", when: is("kind", "order") },
    {
      name: "delivery",
      label: "Delivery or collection",
      type: "select",
      when: is("kind", "order"),
      required: true,
      options: options(["delivery", "Delivery"], ["collection", "Collection"]),
    },
    {
      name: "address",
      label: "Address",
      type: "textarea",
      when: (values) => text(values.delivery) === "delivery" || is("kind", "one_off", "booking")(values),
    },
    {
      name: "frequency",
      label: "How often?",
      type: "select",
      when: is("kind", "repeat"),
      required: true,
      options: options(["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]),
    },
    NOTES,
  ],
  statuses: [
    { value: "new", label: "New" },
    { value: "booked", label: "Booked in" },
    { value: "in_progress", label: "In progress" },
    { value: "done", label: "Done", tone: "good", closed: true },
    { value: "cancelled", label: "Cancelled", tone: "bad", closed: true },
  ],
  checks: (record, today) => [dateCheck("Job", text(record.data.due), today)],
  charge: (record) =>
    num(record.data.price) > 0 ? { description: record.title, amount: num(record.data.price) } : null,
  total: { label: "Value of jobs", value: (values) => num(values.price) },
  steps: ["Add the job and its due date.", "Move it along as you work.", "When it is done, invoice it in one click."],
};

const STOCK: WorkModule = {
  id: "stock",
  title: "Stock",
  one: "stock item",
  description: "What you have, what it cost and when to order more.",
  icon: Boxes,
  titleLabel: "Item",
  kindQuestion: "What kind of item is it?",
  kinds: options(["product", "Product to sell"], ["material", "Material or part"], ["equipment", "Tool or equipment"]),
  fields: [
    { name: "quantity", label: "How many you have", type: "number", required: true, list: true },
    {
      name: "reorder_level",
      label: "Order more when you have",
      type: "number",
      list: true,
      when: is("kind", "product", "material"),
    },
    { name: "unit_cost", label: "Cost each (£)", type: "money", list: true },
    { name: "sale_price", label: "Selling price each (£)", type: "money", when: is("kind", "product") },
    { name: "supplier", label: "Supplier" },
    { name: "place", label: "Where is it kept?" },
    NOTES,
  ],
  statuses: [
    { value: "active", label: "In use", tone: "good" },
    { value: "ordered", label: "More ordered" },
    { value: "retired", label: "No longer used", closed: true },
  ],
  checks: (record) =>
    record.status === "active" &&
    record.data.reorder_level !== null &&
    record.data.reorder_level !== undefined &&
    num(record.data.quantity) <= num(record.data.reorder_level)
      ? [
          {
            level: num(record.data.quantity) === 0 ? "urgent" : "soon",
            title: num(record.data.quantity) === 0 ? "Out of stock" : "Running low",
            detail: `${num(record.data.quantity)} left.`,
          },
        ]
      : [],
  note: (values) => {
    const profit = roundPounds(num(values.sale_price) - num(values.unit_cost));
    return text(values.kind) === "product" && num(values.sale_price) > 0 && num(values.unit_cost) > 0
      ? `You make ${formatMoney(profit)} on each one before other costs.`
      : null;
  },
  total: { label: "Cost of stock", value: (values) => num(values.quantity) * num(values.unit_cost) },
  steps: [
    "Add each item and how many you have.",
    "Set the level to reorder at.",
    "Low items appear on your home page.",
  ],
};

export const GENERAL_MODULES: WorkModule[] = [JOBS, LEADS, STOCK];

export const placementFee = (values: WorkValues) =>
  text(values.kind) === "permanent"
    ? roundPounds((num(values.salary) * num(values.fee_percent)) / 100)
    : roundPounds((num(values.charge_rate) - num(values.pay_rate)) * num(values.days));

export const HR_MODULES: WorkModule[] = [
  {
    id: "client_accounts",
    title: "HR clients",
    one: "client",
    description: "The companies you support and what they pay for.",
    icon: Handshake,
    titleLabel: "Client company",
    kindQuestion: "What do you do for them?",
    kinds: options(
      ["retainer", "HR retainer", "Ongoing monthly support"],
      ["payroll", "Payroll service"],
      ["recruitment", "Recruitment"],
      ["project", "One-off project", "Handbook, audit or restructure"],
    ),
    customerLabel: "Billing details",
    fields: [
      {
        name: "monthly_fee",
        label: "Monthly fee before VAT (£)",
        type: "money",
        list: true,
        when: is("kind", "retainer", "payroll"),
      },
      { name: "project_fee", label: "Project fee before VAT (£)", type: "money", when: is("kind", "project") },
      { name: "employees", label: "How many employees do they have?", type: "number", list: true },
      { name: "hours_included", label: "Hours included each month", type: "number", when: is("kind", "retainer") },
      { name: "pay_day", label: "Pay day", when: is("kind", "payroll"), placeholder: "e.g. 28th, or last Friday" },
      { name: "contact", label: "Main contact" },
      { name: "renewal", label: "Contract renews on", type: "date", list: true },
      NOTES,
    ],
    statuses: [
      { value: "prospect", label: "Talking to them" },
      { value: "active", label: "Active", tone: "good" },
      { value: "paused", label: "Paused" },
      { value: "ended", label: "Ended", closed: true },
    ],
    checks: (record, today) =>
      record.data.renewal ? [dateCheck("Contract renewal", text(record.data.renewal), today)] : [],
    charge: (record) => {
      const monthly = num(record.data.monthly_fee);
      const amount = monthly || num(record.data.project_fee);
      return amount > 0
        ? { description: `${monthly ? "Monthly HR support" : "HR project"}: ${record.title}`, amount }
        : null;
    },
    total: { label: "Monthly fees", value: (values) => num(values.monthly_fee) },
    steps: [
      "Add the client and what you do for them.",
      "Send a proposal, then log cases and vacancies.",
      "Invoice the monthly fee from here.",
    ],
  },
  {
    id: "client_cases",
    title: "Client cases",
    one: "case",
    description: "Employee matters you are handling for clients.",
    icon: FolderOpen,
    titleLabel: "Case reference",
    titleHelp: "Use initials or a reference, not a full name.",
    kindQuestion: "What is the case about?",
    kinds: options(
      ["grievance", "Grievance"],
      ["disciplinary", "Disciplinary"],
      ["absence", "Absence"],
      ["performance", "Performance"],
      ["redundancy", "Redundancy"],
      ["contract", "Contract or policy"],
      ["other", "Something else"],
    ),
    parent: { module: "client_accounts", label: "Client", required: true },
    fields: [
      { name: "opened", label: "Opened on", type: "date", required: true, list: true },
      { name: "adviser", label: "Adviser", list: true },
      { name: "next_step", label: "Next step", required: true },
      { name: "next_date", label: "Do it by", type: "date", required: true, list: true },
      { name: "hours", label: "Hours spent", type: "number" },
      {
        name: "affected",
        label: "How many jobs are at risk?",
        type: "number",
        when: is("kind", "redundancy"),
        required: true,
      },
      { ...NOTES, help: "Leave out health details unless you need them." },
    ],
    statuses: [
      { value: "open", label: "Open" },
      { value: "waiting", label: "Waiting for client" },
      { value: "closed", label: "Closed", tone: "good", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [dateCheck("Next step", text(record.data.next_date), today)];
      if (text(record.data.kind) === "redundancy" && num(record.data.affected) >= 20) {
        checks.push({
          level: "urgent",
          title: "Collective consultation may apply",
          detail: "Extra rules apply to 20 or more redundancies within 90 days.",
          source: "https://www.gov.uk/staff-redundant/redundancy-consultations",
        });
      }
      return checks;
    },
    steps: ["Open a case for a client.", "Always set the next step and a date.", "Close it when the client is happy."],
  },
  {
    id: "placements",
    title: "Client vacancies",
    one: "vacancy",
    description: "Roles you are filling for clients, with your fee worked out.",
    icon: UserSearch,
    titleLabel: "Job title",
    kindQuestion: "What kind of role is it?",
    kinds: options(["permanent", "Permanent"], ["temporary", "Temporary"], ["contract", "Contractor"]),
    parent: { module: "client_accounts", label: "Client", required: true },
    fields: [
      { name: "salary", label: "Yearly salary (£)", type: "money", when: is("kind", "permanent"), required: true },
      {
        name: "fee_percent",
        label: "Your fee (% of salary)",
        type: "number",
        max: 100,
        when: is("kind", "permanent"),
        required: true,
      },
      {
        name: "charge_rate",
        label: "Daily charge to client (£)",
        type: "money",
        when: is("kind", "temporary", "contract"),
        required: true,
      },
      {
        name: "pay_rate",
        label: "Daily cost to you (£)",
        type: "money",
        when: is("kind", "temporary", "contract"),
        required: true,
      },
      { name: "days", label: "Days booked", type: "number", when: is("kind", "temporary", "contract"), required: true },
      { name: "place", label: "Location", list: true },
      { name: "needed_by", label: "Needed by", type: "date", list: true },
      NOTES,
    ],
    statuses: [
      { value: "briefed", label: "Brief agreed" },
      { value: "shortlisting", label: "Shortlisting" },
      { value: "interviewing", label: "Interviewing" },
      { value: "offered", label: "Offer made" },
      { value: "placed", label: "Filled", tone: "good", closed: true },
      { value: "cancelled", label: "Cancelled", tone: "bad", closed: true },
    ],
    checks: (record, today) =>
      record.data.needed_by ? [dateCheck("Vacancy", text(record.data.needed_by), today)] : [],
    note: (values) => {
      const fee = placementFee(values);
      if (fee <= 0) return null;
      return text(values.kind) === "permanent"
        ? `Your fee will be ${formatMoney(fee)} before VAT.`
        : `You keep ${formatMoney(fee)} over the booking.`;
    },
    charge: (record) => {
      const values = record.data;
      const amount =
        text(values.kind) === "permanent"
          ? placementFee(values)
          : roundPounds(num(values.charge_rate) * num(values.days));
      return amount > 0 ? { description: `Recruitment: ${record.title}`, amount } : null;
    },
    total: { label: "Fees and margin", value: placementFee },
    steps: [
      "Add the role and the salary or day rate.",
      "Your fee is worked out as you type.",
      "Invoice the client when the role is filled.",
    ],
  },
  LEADS,
];

export const CONSULTING_MODULES: WorkModule[] = [
  {
    id: "engagements",
    title: "Client projects",
    one: "client project",
    description: "Your projects, with hours and fees against budget.",
    icon: BriefcaseBusiness,
    titleLabel: "Project name",
    kindQuestion: "What kind of work is it?",
    kinds: options(
      ["project", "Fixed project"],
      ["retainer", "Monthly retainer"],
      ["workshop", "Workshop or training"],
      ["review", "Review or audit"],
    ),
    customerLabel: "Client",
    fields: [
      { name: "fee", label: "Fee before VAT (£)", type: "money", required: true, list: true },
      {
        name: "hours_budget",
        label: "Hours allowed",
        type: "number",
        when: is("kind", "project", "retainer", "review"),
      },
      { name: "hours_used", label: "Hours used", type: "number", when: is("kind", "project", "retainer", "review") },
      { name: "people", label: "People attending", type: "number", when: is("kind", "workshop") },
      { name: "date", label: "Workshop date", type: "date", when: is("kind", "workshop"), required: true },
      {
        name: "end_date",
        label: "Finish or renewal date",
        type: "date",
        list: true,
        when: is("kind", "project", "retainer", "review"),
      },
      { name: "lead", label: "Lead consultant", list: true },
      NOTES,
    ],
    statuses: [
      { value: "proposed", label: "Proposed" },
      { value: "active", label: "In progress", tone: "good" },
      { value: "on_hold", label: "On hold" },
      { value: "completed", label: "Completed", tone: "good", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      const budget = num(record.data.hours_budget);
      const used = num(record.data.hours_used);
      if (budget > 0 && used > budget)
        checks.push({ level: "urgent", title: "Over the hours allowed", detail: `${used} of ${budget} hours used.` });
      else if (budget > 0 && used >= budget * 0.8)
        checks.push({ level: "soon", title: "Most of the hours are used", detail: `${used} of ${budget} hours used.` });
      if (record.data.end_date) checks.push(dateCheck("Finish or renewal", text(record.data.end_date), today));
      return checks;
    },
    note: (values) =>
      num(values.fee) > 0 && num(values.hours_budget) > 0
        ? `That is ${formatMoney(roundPounds(num(values.fee) / num(values.hours_budget)))} an hour if you use every hour.`
        : null,
    charge: (record) => (num(record.data.fee) > 0 ? { description: record.title, amount: num(record.data.fee) } : null),
    total: { label: "Fees", value: (values) => num(values.fee) },
    steps: ["Add the project and its fee.", "Update the hours used each week.", "You are warned at 80% of the hours."],
  },
  LEADS,
];

export const EDUCATION_MODULES: WorkModule[] = [
  {
    id: "courses",
    title: "Courses",
    one: "course",
    description: "What you teach, how many places are left and who is teaching.",
    icon: GraduationCap,
    titleLabel: "Course name",
    kindQuestion: "How is it taught?",
    kinds: options(
      ["classroom", "In a classroom"],
      ["online", "Online"],
      ["one_to_one", "One to one"],
      ["in_company", "At a customer's site"],
    ),
    customerLabel: "Customer",
    fields: [
      { name: "start_date", label: "Starts on", type: "date", required: true, list: true },
      { name: "tutor", label: "Tutor", list: true },
      {
        name: "places",
        label: "Places",
        type: "number",
        when: is("kind", "classroom", "online", "in_company"),
        required: true,
        list: true,
      },
      {
        name: "places_booked",
        label: "Places booked",
        type: "number",
        when: is("kind", "classroom", "online", "in_company"),
        list: true,
      },
      {
        name: "price",
        label: "Price before VAT (£)",
        type: "money",
        help: "For each place, or for the whole course if it is one to one or at a customer's site.",
      },
      { name: "room", label: "Room or address", when: is("kind", "classroom", "in_company") },
      { name: "link", label: "Joining link", when: is("kind", "online") },
      { name: "under_18", label: "Are any learners under 18?", type: "yesno", required: true },
      {
        name: "tutor_checked",
        label: "Tutor's safeguarding checks done?",
        type: "yesno",
        when: is("under_18", "yes"),
        required: true,
      },
      NOTES,
    ],
    statuses: [
      { value: "planned", label: "Planned" },
      { value: "open", label: "Taking bookings", tone: "good" },
      { value: "running", label: "Running", tone: "good" },
      { value: "finished", label: "Finished", closed: true },
      { value: "cancelled", label: "Cancelled", tone: "bad", closed: true },
    ],
    checks: (record) => {
      const checks: WorkCheck[] = [];
      const places = num(record.data.places);
      const left = places - num(record.data.places_booked);
      if (places > 0 && left < 0)
        checks.push({ level: "urgent", title: "Overbooked", detail: `${-left} more booked than there are places.` });
      else if (places > 0 && left === 0) checks.push({ level: "ok", title: "Full", detail: "Every place is booked." });
      if (!record.data.tutor) checks.push({ level: "soon", title: "No tutor yet", detail: "Add who is teaching it." });
      if (text(record.data.under_18) === "yes" && text(record.data.tutor_checked) !== "yes") {
        checks.push({
          level: "urgent",
          title: "Safeguarding checks not confirmed",
          detail: "Finish them before the tutor works with under-18s.",
          source: "https://www.gov.uk/find-out-dbs-check",
        });
      }
      return checks;
    },
    charge: (record) => {
      const perPlace = is("kind", "classroom", "online")(record.data);
      const amount = roundPounds(num(record.data.price) * (perPlace ? num(record.data.places_booked) : 1));
      return amount > 0 ? { description: `Course: ${record.title}`, amount } : null;
    },
    total: {
      label: "Booked income",
      value: (values) =>
        num(values.price) * (is("kind", "classroom", "online")(values) ? num(values.places_booked) : 1),
    },
    steps: [
      "Add the course, dates and places.",
      "Update how many places are booked.",
      "You are warned if it is overbooked.",
    ],
  },
  {
    id: "course_bookings",
    title: "Course bookings",
    one: "booking",
    description: "Who has booked, and whether they have paid.",
    icon: Ticket,
    titleLabel: "Booked by",
    titleHelp: "Keep learner details to a minimum, especially for under-18s.",
    kindQuestion: "Who is booking?",
    kinds: options(["person", "One person"], ["group", "Company or school"]),
    customerLabel: "Who to invoice",
    parent: { module: "courses", label: "Course", required: true },
    fields: [
      { name: "places", label: "Number of places", type: "number", when: is("kind", "group"), required: true },
      { name: "booked_on", label: "Booked on", type: "date", required: true, list: true },
      { name: "amount", label: "Amount before VAT (£)", type: "money", list: true },
      {
        name: "support",
        label: "Anything needed to take part?",
        type: "textarea",
        help: "For example large print. Do not record a diagnosis.",
      },
    ],
    statuses: [
      { value: "enquired", label: "Enquired" },
      { value: "booked", label: "Booked" },
      { value: "paid", label: "Paid", tone: "good" },
      { value: "attended", label: "Attended", tone: "good", closed: true },
      { value: "cancelled", label: "Cancelled", tone: "bad", closed: true },
    ],
    charge: (record) =>
      num(record.data.amount) > 0
        ? { description: `Course booking: ${record.title}`, amount: num(record.data.amount) }
        : null,
    total: { label: "Bookings", value: (values) => num(values.amount) },
    steps: ["Pick the course and who is booking.", "Invoice them from here.", "Mark them attended afterwards."],
  },
  LEADS,
];

export const HEALTHCARE_MODULES: WorkModule[] = [
  {
    id: "cover_requests",
    title: "Staff cover",
    one: "cover request",
    description: "Shifts and clinics that need someone. Never enter patient details.",
    icon: CalendarClock,
    titleLabel: "What needs covering?",
    titleHelp: "Do not include patient names.",
    kindQuestion: "What kind of cover?",
    kinds: options(
      ["shift", "Shift"],
      ["clinic", "Clinic session"],
      ["on_call", "On call"],
      ["visit", "Home visit round"],
    ),
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "starts", label: "Starts", type: "time", required: true },
      { name: "ends", label: "Ends", type: "time", required: true },
      { name: "role", label: "Role needed", required: true, list: true },
      { name: "registered", label: "Must they be professionally registered?", type: "yesno", required: true },
      { name: "covered_by", label: "Covered by", list: true },
      {
        name: "registration_checked",
        label: "Registration checked?",
        type: "yesno",
        when: (values) => text(values.registered) === "yes" && Boolean(values.covered_by),
        required: true,
      },
      { name: "agency", label: "Agency used" },
      { name: "cost", label: "Cost (£)", type: "money" },
    ],
    statuses: [
      { value: "open", label: "Needs someone" },
      { value: "offered", label: "Offered" },
      { value: "filled", label: "Covered", tone: "good" },
      { value: "finished", label: "Finished", closed: true },
      { value: "cancelled", label: "Cancelled", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      const days = daysBetween(today, text(record.data.date));
      if (record.status !== "filled" && days <= 7) {
        checks.push({
          level: days <= 2 ? "urgent" : "soon",
          title: days < 0 ? "Date has passed" : "Still not covered",
          detail:
            days < 0
              ? "Mark it finished or cancelled."
              : `${days === 0 ? "It is today" : `${days} ${days === 1 ? "day" : "days"} to go`}.`,
        });
      }
      if (
        record.status === "filled" &&
        text(record.data.registered) === "yes" &&
        text(record.data.registration_checked) !== "yes"
      ) {
        checks.push({
          level: "urgent",
          title: "Registration not checked",
          detail: "Check the professional register before they work.",
        });
      }
      return checks;
    },
    total: { label: "Cover cost", value: (values) => num(values.cost) },
    steps: [
      "Add what needs covering and when.",
      "Say if they must be registered.",
      "Uncovered shifts show on your home page.",
    ],
  },
  {
    id: "equipment",
    title: "Equipment checks",
    one: "equipment item",
    description: "Servicing and safety checks for everything you use.",
    icon: Stethoscope,
    titleLabel: "Item",
    kindQuestion: "What kind of equipment?",
    kinds: options(
      ["clinical", "Clinical equipment"],
      ["fire", "Fire safety"],
      ["lifting", "Hoist or lift"],
      ["vehicle", "Vehicle"],
      ["other", "Something else"],
    ),
    fields: [
      { name: "serial", label: "Serial or registration number" },
      { name: "place", label: "Where is it kept?", list: true },
      { name: "last_checked", label: "Last checked on", type: "date", required: true, list: true },
      {
        name: "every_months",
        label: "Check every (months)",
        type: "number",
        min: 1,
        max: 120,
        required: true,
        list: true,
        help: "Use the maker's or engineer's guidance.",
      },
      { name: "checked_by", label: "Checked by" },
      NOTES,
    ],
    statuses: [
      { value: "in_use", label: "In use", tone: "good" },
      { value: "repair", label: "Being repaired" },
      { value: "retired", label: "No longer used", closed: true },
    ],
    checks: (record, today) => [
      repeatCheck("Check", record.data.last_checked, Math.max(1, num(record.data.every_months)), today),
    ],
    steps: [
      "Add each item and when it was last checked.",
      "Say how often it needs checking.",
      "You are reminded 30 days before.",
    ],
  },
  {
    id: "service_contracts",
    title: "Contracts",
    one: "contract",
    description: "Agreements with the NHS, councils and private customers.",
    icon: FileSignature,
    titleLabel: "Contract name",
    kindQuestion: "Who is it with?",
    kinds: options(["nhs", "NHS"], ["council", "Council"], ["private", "Private customer"]),
    customerLabel: "Who to invoice",
    fields: [
      { name: "monthly_value", label: "Monthly value (£)", type: "money", list: true },
      { name: "start_date", label: "Starts on", type: "date", required: true },
      { name: "end_date", label: "Ends on", type: "date", required: true, list: true },
      { name: "contact", label: "Contract manager" },
      NOTES,
    ],
    statuses: [
      { value: "bidding", label: "Bidding" },
      { value: "active", label: "Active", tone: "good" },
      { value: "ended", label: "Ended", closed: true },
      { value: "lost", label: "Not won", tone: "bad", closed: true },
    ],
    checks: (record, today) =>
      record.status === "active" ? [dateCheck("Contract end", text(record.data.end_date), today)] : [],
    charge: (record) =>
      num(record.data.monthly_value) > 0
        ? { description: `Services for one month: ${record.title}`, amount: num(record.data.monthly_value) }
        : null,
    total: { label: "Monthly value", value: (values) => num(values.monthly_value) },
    steps: [
      "Add each contract and its end date.",
      "Send a proposal for new work.",
      "Invoice the monthly value from here.",
    ],
  },
];

export const LEGAL_MODULES: WorkModule[] = [
  {
    id: "matters",
    title: "Matters",
    one: "matter",
    description: "Client matters from enquiry to close, with opening checks.",
    icon: Scale,
    titleLabel: "Matter name",
    kindQuestion: "What area of law?",
    kinds: options(
      ["conveyancing", "Conveyancing"],
      ["family", "Family"],
      ["private_client", "Wills & probate"],
      ["employment", "Employment"],
      ["commercial", "Commercial"],
      ["dispute", "Disputes"],
      ["other", "Something else"],
    ),
    customerLabel: "Client",
    fields: [
      { name: "opened", label: "Opened on", type: "date", required: true, list: true },
      { name: "fee_earner", label: "Fee earner", required: true, list: true },
      {
        name: "fee_type",
        label: "How do you charge?",
        type: "select",
        required: true,
        options: options(["fixed", "Fixed fee"], ["hourly", "By the hour"]),
      },
      {
        name: "fixed_fee",
        label: "Fixed fee before VAT (£)",
        type: "money",
        when: is("fee_type", "fixed"),
        required: true,
      },
      {
        name: "hourly_rate",
        label: "Hourly rate before VAT (£)",
        type: "money",
        when: is("fee_type", "hourly"),
        required: true,
      },
      { name: "hours", label: "Hours not yet billed", type: "number", when: is("fee_type", "hourly") },
      { name: "property", label: "Property address", type: "textarea", when: is("kind", "conveyancing") },
      { name: "conflict_checked", label: "Conflict check done?", type: "yesno", required: true },
      { name: "identity_checked", label: "Client's identity checked?", type: "yesno", required: true },
      { name: "client_care", label: "Client care letter sent on", type: "date" },
    ],
    statuses: [
      { value: "enquiry", label: "Enquiry" },
      { value: "opening", label: "Opening checks" },
      { value: "open", label: "Open", tone: "good" },
      { value: "waiting", label: "Waiting on others" },
      { value: "closed", label: "Closed", closed: true },
    ],
    checks: (record) => {
      const checks: WorkCheck[] = [];
      const level = ["open", "waiting"].includes(record.status) ? "urgent" : "soon";
      if (text(record.data.conflict_checked) !== "yes")
        checks.push({ level, title: "Conflict check not done", detail: "Finish it before you act." });
      if (text(record.data.identity_checked) !== "yes")
        checks.push({ level, title: "Client identity not checked", detail: "Record it before you act." });
      if (!record.data.client_care)
        checks.push({ level: "soon", title: "Client care letter not sent", detail: "Record the date once it goes." });
      return checks;
    },
    charge: (record) => {
      const values = record.data;
      const amount =
        text(values.fee_type) === "fixed"
          ? num(values.fixed_fee)
          : roundPounds(num(values.hourly_rate) * num(values.hours));
      return amount > 0 ? { description: `Professional fees: ${record.title}`, amount } : null;
    },
    total: {
      label: "Fees to bill",
      value: (values) =>
        text(values.fee_type) === "fixed" ? num(values.fixed_fee) : num(values.hourly_rate) * num(values.hours),
    },
    steps: [
      "Open the matter and choose how you charge.",
      "Finish the conflict and identity checks.",
      "Add key dates so nothing is missed.",
    ],
  },
  {
    id: "key_dates",
    title: "Key dates",
    one: "key date",
    description: "Deadlines you cannot miss.",
    icon: ClipboardCheck,
    titleLabel: "What has to happen?",
    kindQuestion: "What kind of date?",
    kinds: options(
      ["court", "Hearing"],
      ["filing", "Filing deadline"],
      ["limitation", "Limitation date"],
      ["completion", "Completion"],
      ["other", "Something else"],
    ),
    parent: { module: "matters", label: "Matter", required: true },
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "time", label: "Time", type: "time", when: is("kind", "court", "completion") },
      { name: "court", label: "Court or tribunal", when: is("kind", "court") },
      { name: "responsible", label: "Who is responsible?", required: true, list: true },
      {
        name: "second_check",
        label: "Date checked by a second person?",
        type: "yesno",
        when: is("kind", "limitation"),
        required: true,
      },
      NOTES,
    ],
    statuses: [
      { value: "upcoming", label: "Coming up" },
      { value: "done", label: "Done", tone: "good", closed: true },
    ],
    checks: (record, today) => {
      const checks = [dateCheck("Key date", text(record.data.date), today)];
      if (text(record.data.kind) === "limitation" && text(record.data.second_check) !== "yes") {
        checks.push({
          level: "urgent",
          title: "Get the date double-checked",
          detail: "Ask a second person to confirm the limitation date.",
        });
      }
      return checks;
    },
    steps: [
      "Add every deadline to its matter.",
      "Name one person responsible.",
      "It shows on your home page 30 days before.",
    ],
  },
  LEADS,
];
