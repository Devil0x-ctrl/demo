import type { LucideIcon } from "lucide-react";

import type { IndustryRecord, WorkValues } from "../types";

export interface WorkOption {
  value: string;
  label: string;
  description?: string;
}

export interface WorkField {
  name: string;
  label: string;
  type?: "text" | "textarea" | "date" | "time" | "number" | "money" | "select" | "yesno";
  options?: WorkOption[];
  required?: boolean;
  help?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  /** Only asks when it matters, based on the other answers. */
  when?: (values: WorkValues) => boolean;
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

export interface WorkModule {
  id: string;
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
  checks?: (record: IndustryRecord, today: string, parent: IndustryRecord | undefined) => WorkCheck[];
  /** Something worked out while the form is being filled in. */
  note?: (values: WorkValues) => string | null;
  /** What a new invoice for this record starts with. */
  charge?: (record: IndustryRecord) => WorkCharge | null;
  /** The figure added up at the top of the page. */
  total?: { label: string; value: (values: WorkValues) => number };
  steps: string[];
}
