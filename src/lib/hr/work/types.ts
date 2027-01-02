import type { LucideIcon } from "lucide-react";

import type { Employee, WorkRecord, WorkTable, WorkValues } from "../types";

export interface WorkOption {
  value: string;
  label: string;
  description?: string;
}

export interface WorkField {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "time" | "number" | "money" | "select" | "yesno" | "record";
  /** For "record": the kind of record to choose from. Its id is what gets saved. */
  from?: string;
  options?: WorkOption[];
  required?: boolean;
  /** The kind of business that must always answer. */
  requiredFor?: string;
  help?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  /** Only asks when it matters, based on the other answers. */
  when?: (values: WorkValues) => boolean;
  /** Only asked of the people who manage the record. Everyone who can open it can read the answer. */
  staffOnly?: boolean;
  /** Safe for the AI to read, although it is free text. */
  shareWithAi?: boolean;
  /** Shown as a column in the list. */
  list?: boolean;
}

export interface WorkStatus {
  value: string;
  label: string;
  tone?: "good" | "bad";
  /** Finished work is left out of reminders. */
  closed?: boolean;
  when?: (values: WorkValues) => boolean;
}

export interface WorkCheck {
  level: "urgent" | "soon" | "ok" | "info";
  title: string;
  detail: string;
  source?: string;
}

export interface WorkCharge {
  description: string;
  amount: number;
}

export interface WorkContext {
  /** Every record in the same table that this person can see. */
  records: WorkRecord[];
  person?: Employee;
}

export interface WorkModule {
  id: string;
  /** Where the records are kept. Industry records unless it says otherwise. */
  table?: WorkTable;
  /**
   * Who manages it. "work" is managers and HR, "team" is HR and each person's own manager,
   * "hr" is HR only, "finance" is owners, administrators and payroll, and "contracts" adds the legal team. The database enforces the same rules.
   */
  access?: "work" | "team" | "hr" | "finance" | "contracts";
  /** The employee can read their own. */
  sharedWithPerson?: boolean;
  /** Everyone can read records at these stages. */
  everyone?: string[];
  /** Employees can add their own, starting at this stage. */
  selfService?: { status: string; canEdit?: boolean };
  /** Too private to send to the AI assistant. */
  keepFromAi?: boolean;
  person?: { label: string; required?: boolean };
  /** The heading it sits under in the menu, when an industry has many kinds of record. */
  group?: string;
  /** Has its own page instead of a place in the menu and on other records. */
  hidden?: boolean;
  /** Left off the home page, to keep it short. */
  offHome?: boolean;
  title: string;
  /** One of them, in lower case: "property". */
  one: string;
  description: string;
  icon: LucideIcon;
  /** What to call the main name of a record: "Address", "Tenant". */
  titleLabel: string;
  titleHelp?: string;
  /** The first question. The answer decides which other questions appear. */
  kinds: WorkOption[];
  kindQuestion: string;
  fields: WorkField[];
  statuses: WorkStatus[];
  /** What the linked customer is called here: "Landlord", "Client". */
  customerLabel?: string;
  parent?: { module: string; label: string; required?: boolean };
  checks?: (record: WorkRecord, today: string, parent: WorkRecord | undefined, context?: WorkContext) => WorkCheck[];
  /** Something worked out while the form is being filled in. */
  note?: (values: WorkValues) => string | null;
  /** What a new invoice for this record starts with. */
  charge?: (record: WorkRecord) => WorkCharge | null;
  /** The figure added up at the top of the page. */
  total?: { label: string; value: (values: WorkValues) => number };
  steps: string[];
}
