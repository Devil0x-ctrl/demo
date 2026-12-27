export type FormValues = Record<string, string>;

export interface Option {
  value: string;
  label: string;
  description?: string;
}

export interface FieldDefinition {
  name: string;
  /** Ending in (£), (%) or (minutes) shows the unit inside the box instead. */
  label: string;
  type?: "text" | "email" | "tel" | "date" | "time" | "number" | "select" | "textarea";
  options?: Option[];
  required?: boolean;
  /** Spans both columns. */
  wide?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  placeholder?: string;
  help?: string;
  /** Ideas offered while typing. Anything else can still be typed. */
  suggestions?: string[];
  /** Only asks this question when the other answers make it relevant. */
  showWhen?: (values: FormValues) => boolean;
}

const UNIT = /^(.+) \((£|%|minutes)\)$/;

/** Splits "Amount (£)" into its name and its unit. */
export function splitLabel(label: string): { name: string; unit: string | null } {
  const match = UNIT.exec(label);
  return match ? { name: match[1], unit: match[2] } : { name: label, unit: null };
}

/**
 * The questions to ask, given the answers so far. Hiding one question can hide another that depended on it, so this
 * repeats until nothing changes.
 */
export function visibleFields(fields: FieldDefinition[], values: FormValues): FieldDefinition[] {
  let asked = fields;
  for (let pass = 0; pass < fields.length; pass += 1) {
    const names = new Set(asked.map((field) => field.name));
    const hidden = fields.filter((field) => !names.has(field.name)).map((field) => field.name);
    const answers = Object.fromEntries(Object.entries(values).filter(([name]) => !hidden.includes(name)));
    const next = asked.filter((field) => field.showWhen?.(answers) ?? true);
    if (next.length === asked.length) return next;
    asked = next;
  }
  return asked;
}

/** The answers to the questions on screen. Anything typed into a question that is now hidden is left out. */
export function askedAnswers(asked: FieldDefinition[], values: FormValues): FormValues {
  return Object.fromEntries(asked.map(({ name }) => [name, (values[name] ?? "").trim()]));
}

const showDate = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function numberProblem(field: FieldDefinition, answer: string): string | null {
  const value = Number(answer);
  if (!Number.isFinite(value)) return "Enter a number.";
  const { unit } = splitLabel(field.label);
  const show = (limit: number | string) => {
    const text = Number(limit).toLocaleString("en-GB");
    if (unit === "£") return `£${text}`;
    return unit === "%" ? `${text}%` : text;
  };
  if (field.min !== undefined && value < Number(field.min)) {
    return Number(field.min) > 0 && Number(field.min) < 1
      ? "Enter an amount above zero."
      : `Enter ${show(field.min)} or more.`;
  }
  if (field.max !== undefined && value > Number(field.max)) return `Enter ${show(field.max)} or less.`;
  if (field.step === "any") return null;
  const step = Number(field.step ?? 1);
  // Works in whole steps, because 0.1 + 0.2 is not quite 0.3 to a computer.
  const steps = (value - Number(field.min ?? 0)) / step;
  const offset = step < 1 ? value / step : steps;
  if (Math.abs(offset - Math.round(offset)) < 1e-6) return null;
  return step < 1 ? "Use no more than two decimal places." : "Enter a whole number.";
}

/** Explains what is wrong with one answer, or returns null. */
export function fieldProblem(field: FieldDefinition, answer: string): string | null {
  if (!answer) {
    if (!field.required) return null;
    if (field.type === "select") return "Choose an answer.";
    return field.type === "date" ? "Choose a date." : "Fill this in.";
  }
  if (field.type === "number") return numberProblem(field, answer);
  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answer))
    return "Enter an email like name@company.co.uk.";
  if (field.type === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(answer)) return "Choose a date.";
    if (field.min && answer < String(field.min)) return `Choose ${showDate(String(field.min))} or later.`;
    if (field.max && answer > String(field.max)) return `Choose ${showDate(String(field.max))} or earlier.`;
  }
  return null;
}
