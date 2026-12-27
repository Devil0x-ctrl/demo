import type { OrgRole, Workspace } from "../hr/types";

/** The people a visitor can be. Administrators see the same as the CEO, so they are not shown twice. */
export type DemoRole = Exclude<OrgRole, "admin">;

export interface Persona {
  role: DemoRole;
  /** Shown to visitors in place of the app's own name for the role. */
  label: string;
  name: string;
  /** Their record in the sample company. */
  employeeId: string;
  summary: string;
}

export const PERSONAS: readonly Persona[] = [
  {
    role: "owner",
    label: "CEO",
    name: "Rachel Stone",
    employeeId: "demo-employee-14",
    summary: "The whole company: people, money, work and who has access.",
  },
  {
    role: "hr_manager",
    label: "HR team",
    name: "Amelia Carter",
    employeeId: "demo-employee-1",
    summary: "Every staff record, hiring, leave and right to work.",
  },
  {
    role: "manager",
    label: "Line manager",
    name: "James Wilson",
    employeeId: "demo-employee-6",
    summary: "Leave, rota, hours and reviews for one team.",
  },
  {
    role: "payroll",
    label: "Payroll",
    name: "George Thompson",
    employeeId: "demo-employee-4",
    summary: "Pay, expenses, bills, invoices and budgets.",
  },
  {
    role: "legal",
    label: "Legal team",
    name: "Omar Haddad",
    employeeId: "demo-employee-15",
    summary: "Contracts, licences and insurance. No pay, no staff files.",
  },
  {
    role: "it",
    label: "IT team",
    name: "Chloe Reed",
    employeeId: "demo-employee-16",
    summary: "AI and connected services. No company records.",
  },
  {
    role: "employee",
    label: "Employee",
    name: "Noah Williams",
    employeeId: "demo-employee-2",
    summary: "One person's own leave, shifts, expenses and training.",
  },
];

export const isDemoRole = (value: unknown): value is DemoRole => PERSONAS.some((persona) => persona.role === value);

export const findPersona = (role: OrgRole): Persona => PERSONAS.find((persona) => persona.role === role) ?? PERSONAS[0];

/** The login each person would have. The CEO keeps the name the sample has always used. */
export const demoUserId = (role: OrgRole) => (role === "owner" || role === "admin" ? "demo-user" : `demo-user-${role}`);

/** The sample workspace, seen by one person. */
export function demoWorkspaceFor(workspace: Workspace, role: OrgRole): Workspace {
  const { name } = findPersona(role);
  return {
    ...workspace,
    role,
    user: { id: demoUserId(role), name, email: `${name.toLowerCase().replace(" ", ".")}@northstar.example` },
  };
}

/** Opens the sample as someone else, at a page inside the app. */
export const demoLink = (role: DemoRole, next = "/dashboard/hr", business?: string | null) =>
  `/demo/open?${new URLSearchParams({ as: role, ...(business ? { business } : {}), next })}`;
