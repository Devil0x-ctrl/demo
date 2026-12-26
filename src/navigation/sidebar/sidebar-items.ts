import {
  BrainCircuit,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Contact,
  FileText,
  LayoutDashboard,
  type LucideIcon,
  ReceiptText,
  Scale,
  Star,
  UserRoundSearch,
  Users,
  Wallet,
} from "lucide-react";

import { findIndustry } from "@/lib/hr/industries";
import type { Permissions } from "@/lib/hr/permissions";
import { findModule, moduleAccess, modulesFor, workUrl } from "@/lib/hr/work";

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
  /** Shown to whoever may open this kind of record. */
  module?: string;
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

const moduleItem = (id: string): NavSubItem => {
  const module = findModule(id);
  return {
    id: `work-${id}`,
    module: id,
    title: module?.title ?? id,
    url: workUrl(id),
    keywords: [module?.one ?? "", ...(module?.kinds.map((kind) => kind.label) ?? [])],
  };
};

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    items: [{ id: "overview", title: "Home", url: "/dashboard/hr", icon: LayoutDashboard }],
  },
  {
    id: 3,
    label: "People & HR",
    items: [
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
            id: "onboarding",
            title: "Starters & leavers",
            url: "/dashboard/hr/onboarding",
            keywords: ["onboarding", "offboarding", "checklist"],
          },
          {
            id: "org-chart",
            title: "Org chart",
            url: "/dashboard/hr/org-chart",
            needs: "review",
            keywords: ["structure", "managers", "hierarchy"],
            badge: "new",
          },
          moduleItem("journeys"),
          moduleItem("assets"),
          moduleItem("contractors"),
          moduleItem("help_cases"),
          moduleItem("articles"),
          {
            id: "surveys",
            title: "Staff surveys",
            url: "/dashboard/hr/surveys",
            keywords: ["engagement", "eNPS", "feedback", "happiness"],
            badge: "new",
          },
          moduleItem("recognition"),
        ],
      },
      {
        id: "hiring",
        title: "Hiring",
        icon: UserRoundSearch,
        subItems: [
          moduleItem("job_openings"),
          {
            id: "recruitment",
            title: "Candidates",
            url: "/dashboard/hr/recruitment",
            keywords: ["recruitment", "candidates", "jobs"],
            needs: "manageHr",
          },
          moduleItem("interviews"),
          moduleItem("opportunities"),
        ],
      },
      {
        id: "talent",
        title: "Growth & learning",
        icon: Star,
        subItems: [
          {
            id: "performance",
            title: "Goals",
            url: "/dashboard/hr/performance",
            keywords: ["performance", "objectives"],
          },
          moduleItem("reviews"),
          moduleItem("check_ins"),
          moduleItem("feedback"),
          moduleItem("development"),
          moduleItem("skills"),
          {
            id: "skills-map",
            title: "Skills map",
            url: "/dashboard/hr/skills-map",
            needs: "review",
            keywords: ["gaps", "matrix", "talent marketplace"],
            badge: "new",
          },
          moduleItem("training"),
          moduleItem("training_courses"),
          moduleItem("talent_reviews"),
          {
            id: "talent-grid",
            title: "Talent grid",
            url: "/dashboard/hr/talent-grid",
            needs: "manageHr",
            keywords: ["nine box", "potential", "calibration"],
            badge: "new",
          },
          moduleItem("succession"),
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
          moduleItem("shift_offers"),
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
          {
            id: "pay-review",
            title: "Pay review",
            url: "/dashboard/hr/pay-review",
            needs: "payroll",
            keywords: ["raise", "merit", "compensation", "bonus"],
            badge: "new",
          },
          moduleItem("reward_statements"),
          { id: "expenses", title: "Expenses", url: "/dashboard/hr/expenses" },
          { id: "benefits", title: "Benefits", url: "/dashboard/hr/benefits" },
        ],
      },
      {
        id: "planning",
        title: "Planning & spending",
        icon: ChartNoAxesCombined,
        subItems: [
          {
            id: "workforce-plan",
            title: "Workforce plan",
            url: "/dashboard/hr/workforce-plan",
            needs: "manageHr",
            keywords: ["headcount", "scenario", "forecast"],
            badge: "new",
          },
          moduleItem("planned_roles"),
          {
            id: "cash-flow",
            title: "Cash flow",
            url: "/dashboard/hr/cash-flow",
            needs: "finance",
            keywords: ["forecast", "bank", "money"],
            badge: "new",
          },
          moduleItem("bills"),
          moduleItem("suppliers"),
          moduleItem("purchase_requests"),
          moduleItem("budgets"),
          moduleItem("contracts"),
          moduleItem("fixed_assets"),
        ],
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
            needs: "compliance",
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
        subItems: [
          {
            id: "ai-legal",
            title: "Legal helper",
            url: "/dashboard/hr/ai-workspace/legal",
            needs: "legal",
            badge: "new",
          },
          {
            id: "ai-recruiting",
            title: "Hiring helper",
            url: "/dashboard/hr/ai-workspace/recruiting",
            needs: "manageHr",
          },
          {
            id: "ai-performance",
            title: "Review helper",
            url: "/dashboard/hr/ai-workspace/performance",
            needs: "review",
          },
          { id: "ai-learning", title: "Training helper", url: "/dashboard/hr/ai-workspace/learning", needs: "review" },
          { id: "ai-rota", title: "Rota helper", url: "/dashboard/hr/ai-workspace/rota", needs: "review" },
          { id: "ai-payroll", title: "Payroll checker", url: "/dashboard/hr/ai-workspace/payroll", needs: "payroll" },
          {
            id: "ai-planning",
            title: "Planning helper",
            url: "/dashboard/hr/ai-workspace/planning",
            needs: "manageHr",
          },
          { id: "ai-spending", title: "Spending helper", url: "/dashboard/hr/ai-workspace/spending", needs: "finance" },
          { id: "ai-hrbp", title: "People conversations", url: "/dashboard/hr/ai-workspace/hrbp", needs: "review" },
          {
            id: "ai-analytics",
            title: "Workforce questions",
            url: "/dashboard/hr/ai-workspace/analytics",
            needs: "review",
          },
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
          {
            id: "ai-settings",
            title: "AI & security",
            url: "/dashboard/hr/ai-settings",
            needs: "connect",
            keywords: ["API key", "OpenAI", "Claude", "Gemini", "rules", "downloads"],
            badge: "new",
          },
          {
            id: "integrations",
            title: "Integrations",
            url: "/dashboard/hr/integrations",
            needs: "connect",
            keywords: ["Slack", "Teams", "calendar", "Xero", "Companies House"],
          },
        ],
      },
    ],
  },
];

/** Selling and billing, which every kind of business needs. */
const MONEY_ITEMS: NavMainItem[] = [
  {
    id: "proposals",
    title: "Proposals",
    icon: FileText,
    url: "/dashboard/hr/proposals",
    needs: "viewWork",
    keywords: ["quote", "quotation", "estimate", "tender", "bid"],
  },
  {
    id: "customers",
    title: "Customers",
    icon: Contact,
    url: "/dashboard/hr/customers",
    needs: "viewWork",
    keywords: ["clients", "landlords", "contacts"],
  },
  {
    id: "invoices",
    title: "Invoices",
    icon: ReceiptText,
    url: "/dashboard/hr/invoices",
    needs: "finance",
    keywords: ["billing", "VAT", "money"],
  },
];

/** The pages for one industry, such as Properties and Tenancies for a lettings agency. */
const getWorkGroup = (industry: string | null): NavGroup => ({
  id: 2,
  label: findIndustry(industry)?.label ?? "Your work",
  items: [
    ...modulesFor(industry).map(
      (module): NavMainLinkItem => ({
        id: `work-${module.id}`,
        title: module.title,
        icon: module.icon,
        url: workUrl(module.id),
        needs: "viewWork",
        keywords: [module.one, ...module.kinds.map((kind) => kind.label)],
      }),
    ),
    ...MONEY_ITEMS,
  ],
});

/** Keeps only what this person can use, and drops sections left empty. */
export function getSidebarItems(permissions: Permissions, industry: string | null): NavGroup[] {
  const allowed = (item: NavItemBase) => {
    if (item.needs && !permissions[item.needs]) return false;
    const module = item.module ? findModule(item.module) : undefined;
    return !module || moduleAccess(module, permissions).view;
  };
  const [home, ...rest] = sidebarItems;
  return [home, getWorkGroup(industry), ...rest]
    .map((group) => ({
      ...group,
      items: group.items.filter(allowed).flatMap((item): NavMainItem[] => {
        if (!item.subItems) return [item];
        const subItems = item.subItems.filter(allowed);
        return subItems.length > 0 ? [{ ...item, subItems }] : [];
      }),
    }))
    .filter((group) => group.items.length > 0);
}
