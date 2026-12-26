import type { OrgRole } from "./types";

/** Controls what the interface offers. The database enforces the same rules on every request. */
export function getPermissions(role: OrgRole) {
  const isAdmin = role === "owner" || role === "admin";
  const isHr = isAdmin || role === "hr_manager";
  return {
    admin: isAdmin,
    manageHr: isHr,
    review: isHr || role === "manager",
    payroll: isAdmin || role === "payroll",
    finance: isAdmin || role === "payroll",
    /** Properties, projects, proposals and the rest of the company's own work. */
    manageWork: isHr || role === "manager",
    viewWork: isHr || role === "manager" || role === "payroll",
    /** Contracts, licences and insurance. */
    legal: isAdmin || role === "legal",
    compliance: isHr || role === "legal",
    /** Connecting services and AI. Never opens staff records by itself. */
    connect: isAdmin || role === "it",
    viewPay: isHr || role === "payroll",
    reviewTimesheets: isHr || role === "manager" || role === "payroll",
    reviewExpenses: isHr || role === "manager" || role === "payroll",
  };
}

export type Permissions = ReturnType<typeof getPermissions>;

export const ROLE_LABELS: Record<OrgRole, string> = {
  owner: "Owner",
  admin: "Administrator",
  hr_manager: "HR manager",
  manager: "Line manager",
  payroll: "Payroll",
  legal: "Legal",
  it: "IT",
  employee: "Employee",
};
