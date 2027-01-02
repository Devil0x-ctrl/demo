import { type Cell, clean, plainHeading, readDate, usesMonthFirst } from "./donations/read";
import type { Employee, NewRow } from "./types";

/** What a staff list can hold, with the headings other HR, payroll and CSCS lists use for it. */
export const STAFF_COLUMNS = {
  first: { label: "First name", names: ["first name", "forename", "forenames", "given name", "firstname"] },
  last: { label: "Last name", names: ["last name", "surname", "family name", "lastname"] },
  name: { label: "Full name", names: ["full name", "employee name", "name", "employee", "worker", "staff name"] },
  job: { label: "Job title", names: ["job title", "job", "role", "position", "trade", "occupation"] },
  start: {
    label: "Start date",
    names: ["start date", "date started", "started", "employment start date", "date of joining", "hire date", "joined"],
  },
  number: {
    label: "Employee number",
    names: [
      "employee number",
      "employee no",
      "payroll no",
      "staff no",
      "works no",
      "employee id",
      "payroll number",
      "payroll id",
      "works number",
      "staff id",
    ],
  },
  department: { label: "Department", names: ["department", "team", "division"] },
  location: { label: "Location", names: ["location", "site", "office", "branch", "workplace"] },
  email: { label: "Work email", names: ["work email", "email", "e mail", "email address", "company email"] },
  phone: {
    label: "Work phone",
    names: ["work phone", "phone", "mobile", "telephone", "phone number", "mobile number"],
  },
  manager: { label: "Line manager", names: ["line manager", "manager", "reports to", "supervisor", "manager name"] },
  end: { label: "End date", names: ["end date", "leaving date", "contract end date", "date left"] },
  checked: {
    label: "Right to work checked on",
    names: [
      "right to work checked on",
      "right to work check date",
      "right to work checked",
      "rtw check date",
      "rtw checked",
      "rtw date",
    ],
  },
  permission: {
    label: "Right to work ends",
    names: [
      "right to work ends",
      "right to work expiry",
      "rtw expiry",
      "rtw ends",
      "visa expiry",
      "visa expires",
      "visa end date",
    ],
  },
  card: {
    label: "Skills card runs out",
    names: [
      "skills card runs out",
      "cscs expiry",
      "cscs card expiry",
      "cscs expires",
      "card expiry",
      "skills card expiry",
      "cscs expiry date",
    ],
  },
} as const satisfies Record<string, { label: string; names: readonly string[] }>;

export type StaffColumn = keyof typeof STAFF_COLUMNS;
export type StaffMapping = Partial<Record<StaffColumn, number>>;
export const STAFF_COLUMN_KEYS = Object.keys(STAFF_COLUMNS) as StaffColumn[];
export const MAX_STAFF = 500;

export interface StaffRow {
  employee: Omit<NewRow<"employees">, "linked_user_id">;
  /** As written in the file. Matched to a person once everyone has been added. */
  manager: string;
  checkedOn: string | null;
  permissionEnds: string | null;
}

export interface StaffRead {
  rows: StaffRow[];
  skipped: { row: number; reason: string }[];
  /** Worth a look, but not a reason to leave someone out. */
  notes: string[];
}

export function guessStaffMapping(headings: string[]): StaffMapping {
  const plain = headings.map(plainHeading);
  const taken = new Set<number>();
  const mapping: StaffMapping = {};
  for (const key of STAFF_COLUMN_KEYS) {
    const names: readonly string[] = STAFF_COLUMNS[key].names;
    for (const name of names) {
      const index = plain.findIndex((heading, position) => heading === name && !taken.has(position));
      if (index < 0) continue;
      mapping[key] = index;
      taken.add(index);
      break;
    }
  }
  return mapping;
}

export const hasNeeded = (mapping: StaffMapping) =>
  (mapping.name !== undefined || (mapping.first !== undefined && mapping.last !== undefined)) &&
  mapping.job !== undefined &&
  mapping.start !== undefined;

/** Lists often start with a title or a date, so the row that names the most columns is used. */
export function findStaffHeadings(rows: Cell[][]): number {
  const scores = rows.slice(0, 20).map((row) => Object.keys(guessStaffMapping(row.map(clean))).length);
  return Math.max(0, scores.indexOf(Math.max(...scores)));
}

/** "Smith, Anna" and "Anna Smith" are the same person. */
function splitName(full: string): [first: string, last: string] {
  if (full.includes(",")) {
    const [last, first = ""] = full.split(",", 2).map((part) => part.trim());
    return [first, last];
  }
  const parts = full.split(" ");
  return parts.length < 2 ? [full, ""] : [parts.slice(0, -1).join(" "), parts.at(-1) ?? ""];
}

const isEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) && value.length <= 254;
const sameText = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();
export const personKey = (first: string, last: string) => `${sameText(first)} ${sameText(last)}`.trim();

const countOf = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;

/** Turns a spreadsheet into staff records. Nobody already on the list is added twice. */
export function readStaff(
  rows: Cell[][],
  mapping: StaffMapping,
  {
    existing,
    today,
    firstRow,
    asksForCard,
  }: { existing: Employee[]; today: string; firstRow: number; asksForCard: boolean },
): StaffRead {
  const cell = (row: Cell[], key: StaffColumn) => {
    const index = mapping[key];
    return index === undefined ? undefined : row[index];
  };
  const words = (row: Cell[], key: StaffColumn, limit = 120) => clean(cell(row, key)).slice(0, limit);
  const monthFirst = Object.fromEntries(
    (["start", "end", "checked", "permission", "card"] as const).map((key) => [
      key,
      usesMonthFirst(rows.map((row) => cell(row, key))),
    ]),
  );
  const dateIn = (row: Cell[], key: "start" | "end" | "checked" | "permission" | "card") =>
    readDate(cell(row, key), monthFirst[key]);

  const people = new Set(existing.map((person) => personKey(person.first_name, person.last_name)));
  const emails = new Set(existing.map((person) => sameText(person.work_email)).filter(Boolean));
  const numbers = new Set(existing.map((person) => sameText(person.employee_number)));
  let next = Math.max(0, ...existing.map((person) => Number(/\d{1,8}$/.exec(person.employee_number)?.[0] ?? 0)));
  // Numbers written in the file are kept free, so a made-up one never takes somebody else's.
  const written = new Set(rows.map((row) => sameText(words(row, "number", 40))).filter(Boolean));
  const makeNumber = () => {
    let number: string;
    do {
      next += 1;
      number = `EMP-${String(next).padStart(3, "0")}`;
    } while (numbers.has(number.toLowerCase()) || written.has(number.toLowerCase()));
    return number;
  };

  const result: StaffRead = { rows: [], skipped: [], notes: [] };
  const unread = { email: 0, date: 0, number: 0 };
  rows.forEach((row, index) => {
    if (row.every((value) => clean(value) === "")) return;
    const skip = (reason: string) => {
      result.skipped.push({ row: firstRow + index, reason });
    };
    const [splitFirst, splitLast] = splitName(words(row, "name", 160));
    const first = words(row, "first") || splitFirst;
    const last = words(row, "last") || splitLast;
    if (!first || !last) return skip("No first and last name");
    const job = words(row, "job");
    if (!job) return skip("No job title");
    const start = dateIn(row, "start");
    if (!start) return skip("The start date is missing or not a date");
    const end = dateIn(row, "end");
    if (end && end < start) return skip("The end date is before the start date");
    if (end && end < today) return skip("Already left");

    const written_email = words(row, "email", 254).toLowerCase();
    const email = isEmail(written_email) ? written_email : null;
    if (written_email && !email) unread.email += 1;
    // Two people can share a name, but not an email. Without an email, a repeated name is treated as a repeat.
    if (email ? emails.has(email) : people.has(personKey(first, last))) return skip("Already on your staff list");
    for (const key of ["end", "checked", "permission", "card"] as const) {
      if (clean(cell(row, key)) && !dateIn(row, key)) unread.date += 1;
    }

    const ownNumber = words(row, "number", 40);
    const isTaken = numbers.has(ownNumber.toLowerCase());
    if (ownNumber && isTaken) unread.number += 1;
    const number = ownNumber && !isTaken ? ownNumber : makeNumber();
    numbers.add(number.toLowerCase());
    people.add(personKey(first, last));
    if (email) emails.add(email);

    const cardEnds = dateIn(row, "card");
    const checkedOn = dateIn(row, "checked");
    result.rows.push({
      employee: {
        first_name: first,
        last_name: last,
        employee_number: number,
        job_title: job,
        department: words(row, "department") || null,
        location: words(row, "location") || null,
        work_email: email,
        phone: words(row, "phone", 40) || null,
        start_date: start,
        end_date: end,
        // A new starter is usually on probation. Anyone longer here is not put back on it.
        employment_status: start > sixMonthsBefore(today) ? "probation" : "active",
        manager_employee_id: null,
        ...(asksForCard && cardEnds ? { card_needed: "yes" as const, card_expires: cardEnds } : {}),
      },
      manager: words(row, "manager", 160),
      checkedOn: checkedOn && checkedOn <= today ? checkedOn : null,
      permissionEnds: dateIn(row, "permission"),
    });
  });
  if (result.rows.length > MAX_STAFF) {
    result.notes.push(`Only the first ${MAX_STAFF} people are added at once. Import the file again for the rest.`);
    result.rows = result.rows.slice(0, MAX_STAFF);
  }
  if (unread.email > 0)
    result.notes.push(`${countOf(unread.email, "email is", "emails are")} not valid and left empty.`);
  if (unread.date > 0) result.notes.push(`${countOf(unread.date, "date", "dates")} could not be read and left empty.`);
  if (unread.number > 0)
    result.notes.push(
      `${countOf(unread.number, "employee number was", "employee numbers were")} already used, so a new one is given.`,
    );
  return result;
}

const sixMonthsBefore = (today: string) => {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 6);
  return date.toISOString().slice(0, 10);
};

/** Finds each person's manager by email, number or name. A name two people share is left for someone to choose. */
export function matchManagers(rows: StaffRow[], added: Employee[], everyone: Employee[]) {
  const find = (written: string) => {
    const wanted = sameText(written);
    if (!wanted) return null;
    const [first, last] = splitName(written);
    const matches = everyone.filter(
      (person) =>
        sameText(person.work_email) === wanted ||
        sameText(person.employee_number) === wanted ||
        personKey(person.first_name, person.last_name) === personKey(first, last),
    );
    return matches.length === 1 ? matches[0].id : null;
  };
  const found: { id: string; manager: string }[] = [];
  let missing = 0;
  for (const row of rows) {
    if (!row.manager) continue;
    const person = added.find((one) => one.employee_number === row.employee.employee_number);
    const manager = find(row.manager);
    if (person && manager && manager !== person.id) found.push({ id: person.id, manager });
    else missing += 1;
  }
  return { found, missing };
}

/** Given to people who do not have a list yet, and used to show how an import works. */
export const STAFF_TEMPLATE: string[][] = [
  [
    "First name",
    "Last name",
    "Job title",
    "Start date",
    "Employee number",
    "Department",
    "Location",
    "Work email",
    "Work phone",
    "Line manager",
    "Right to work checked on",
    "Right to work ends",
    "Skills card runs out",
  ],
  [
    "Ella",
    "Morris",
    "Site Supervisor",
    "04/03/2024",
    "",
    "Construction",
    "Mill Road site",
    "ella.morris@example.com",
    "",
    "",
    "01/03/2024",
    "",
    "30/11/2028",
  ],
  [
    "Jakub",
    "Nowak",
    "Bricklayer",
    "12/01/2026",
    "",
    "Construction",
    "Mill Road site",
    "",
    "",
    "Ella Morris",
    "09/01/2026",
    "",
    "14/06/2029",
  ],
  [
    "Hannah",
    "Price",
    "Site Administrator",
    "02/11/2026",
    "",
    "Office",
    "Head office",
    "hannah.price@example.com",
    "",
    "Ella Morris",
    "",
    "",
    "",
  ],
];
