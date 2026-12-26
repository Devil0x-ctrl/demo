import {
  BrainCircuit,
  Building2,
  CalendarDays,
  LayoutDashboard,
  type LucideIcon,
  ReceiptText,
  Scale,
  Users,
  Wallet,
} from "lucide-react";

import type { Permissions } from "@/lib/hr/permissions";

export type NavBadge = "new" | "updated" | "soon";

interface NavItemBase {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
  /** Hidden from people without this permission. Leave out to show it to everyone. */
  needs?: keyof Permissions;
  /** Other words people might search for. */
  keywords?: string[];
}

export interface NavSubItem extends NavItemBase {
  url: string;
}

export interface NavMainLinkItem extends NavItemBase {
  url: string;
  subItems?: never;
}

export interface NavMainParentItem extends NavItemBase {
  subItems: NavSubItem[];
}

export type NavMainItem = NavMainLinkItem | NavMainParentItem;

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    items: [
      { id: "overview", title: "Home", url: "/dashboard/hr", icon: LayoutDashboard },
      {
        id: "people",
        title: "People",
        icon: Users,
        subItems: [
          {
            id: "employees",
            title: "Employees",
            url: "/dashboard/hr/employees",
            keywords: ["staff", "directory", "team"],
          },
          {
            id: "recruitment",
            title: "Hiring",
            url: "/dashboard/hr/recruitment",
            keywords: ["recruitment", "candidates", "jobs"],
            needs: "manageHr",
          },
          {
            id: "onboarding",
            title: "Starters & leavers",
            url: "/dashboard/hr/onboarding",
            keywords: ["onboarding", "offboarding", "checklist"],
          },
          { id: "performance", title: "Goals", url: "/dashboard/hr/performance", keywords: ["performance", "reviews"] },
        ],
      },
      {
        id: "time",
        title: "Time",
        icon: CalendarDays,
        subItems: [
          {
            id: "leave",
            title: "Leave",
            url: "/dashboard/hr/leave",
            keywords: ["holiday", "absence", "sick", "time off"],
          },
          { id: "rota", title: "Rota", url: "/dashboard/hr/rota", keywords: ["schedule", "planning"] },
          { id: "shifts", title: "Shift list", url: "/dashboard/hr/shifts" },
          {
            id: "attendance",
            title: "Hours & time clock",
            url: "/dashboard/hr/attendance",
            keywords: ["timesheets", "attendance", "clock in"],
          },
        ],
      },
      {
        id: "pay",
        title: "Pay",
        icon: Wallet,
        subItems: [
          {
            id: "payroll",
            title: "Pay runs",
            url: "/dashboard/hr/payroll",
            keywords: ["payroll", "wages"],
            needs: "payroll",
          },
          {
            id: "pay-rates",
            title: "Pay rates",
            url: "/dashboard/hr/pay-rates",
            keywords: ["salary", "wages"],
            needs: "viewPay",
          },
          { id: "expenses", title: "Expenses", url: "/dashboard/hr/expenses" },
          { id: "benefits", title: "Benefits", url: "/dashboard/hr/benefits" },
        ],
      },
      {
        id: "invoices",
        title: "Invoices",
        icon: ReceiptText,
        url: "/dashboard/hr/invoices",
        badge: "new",
        needs: "finance",
        keywords: ["customers", "billing", "VAT", "money"],
      },
      {
        id: "compliance",
        title: "Compliance",
        icon: Scale,
        subItems: [
          {
            id: "employer-check",
            title: "Employer check",
            url: "/dashboard/hr/employer-check",
            keywords: ["law", "legal", "Employment Rights Act", "probation"],
            badge: "new",
            needs: "manageHr",
          },
          {
            id: "company-records",
            title: "Licences & insurance",
            url: "/dashboard/hr/company-records",
            keywords: ["insurance", "ICO", "CIS", "redress", "membership"],
            needs: "manageHr",
          },
          {
            id: "visa-status",
            title: "Right to work",
            url: "/dashboard/hr/visa-status",
            keywords: ["visa", "immigration"],
            needs: "manageHr",
          },
          {
            id: "documents",
            title: "Documents",
            url: "/dashboard/hr/documents",
            keywords: ["contracts", "files"],
            needs: "manageHr",
          },
          { id: "policies", title: "Policies", url: "/dashboard/hr/policies" },
          { id: "reports", title: "Reports", url: "/dashboard/hr/reports", needs: "review" },
        ],
      },
      {
        id: "ai",
        title: "AI helpers",
        icon: BrainCircuit,
        needs: "review",
        subItems: [
          { id: "ai-hrbp", title: "People conversations", url: "/dashboard/hr/ai-workspace/hrbp" },
          { id: "ai-analytics", title: "Workforce questions", url: "/dashboard/hr/ai-workspace/analytics" },
          {
            id: "ai-compensation",
            title: "Pay reviews",
            url: "/dashboard/hr/ai-workspace/compensation",
            needs: "viewPay",
          },
          {
            id: "ai-market-pricing",
            title: "Salary benchmarks",
            url: "/dashboard/hr/ai-workspace/market-pricing",
            needs: "viewPay",
          },
        ],
      },
      {
        id: "company",
        title: "Company",
        icon: Building2,
        subItems: [
          { id: "settings", title: "Settings", url: "/dashboard/hr/settings", keywords: ["organisation"] },
          { id: "access", title: "Access & roles", url: "/dashboard/hr/access", needs: "admin" },
          { id: "integrations", title: "Integrations", url: "/dashboard/hr/integrations", needs: "admin" },
        ],
      },
    ],
  },
];

/** Keeps only what this person can use, and drops sections left empty. */
export function getSidebarItems(permissions: Permissions): NavGroup[] {
  const allowed = (item: NavItemBase) => !item.needs || permissions[item.needs];
  return sidebarItems.map((group) => ({
    ...group,
    items: group.items.filter(allowed).flatMap((item): NavMainItem[] => {
      if (!item.subItems) return [item];
      const subItems = item.subItems.filter(allowed);
      return subItems.length > 0 ? [{ ...item, subItems }] : [];
    }),
  }));
}
