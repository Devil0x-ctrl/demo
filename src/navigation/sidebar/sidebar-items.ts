import {
  BrainCircuit,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Contact,
  FileText,
  House,
  Landmark,
  LayoutDashboard,
  type LucideIcon,
  ReceiptText,
  Scale,
  ShieldCheck,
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
  /** Only for companies in this industry. */
  industry?: string;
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
            id: "cleared-to-work",
            title: "Cleared to work",
            url: "/dashboard/hr/cleared-to-work",
            keywords: ["subcontractor", "site", "right to work", "proof", "Home Office"],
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
            id: "ai-agents",
            title: "AI agents",
            url: "/dashboard/hr/ai-agents",
            needs: "viewWork",
            keywords: ["remind", "reminder", "chase", "invoice agent", "automatic", "email"],
            badge: "new",
          },
          {
            id: "ai-invoicing",
            title: "Ask about invoices",
            url: "/dashboard/hr/ai-workspace/invoicing",
            needs: "finance",
            badge: "new",
          },
          {
            id: "ai-legal",
            title: "Legal helper",
            url: "/dashboard/hr/ai-workspace/legal",
            needs: "legal",
            badge: "new",
          },
          {
            id: "ai-lettings",
            title: "Lettings helper",
            url: "/dashboard/hr/ai-workspace/lettings",
            needs: "viewWork",
            industry: "lettings",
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
          {
            id: "plan",
            title: "Plan & payment",
            url: "/dashboard/hr/plan",
            needs: "admin",
            keywords: ["price", "billing", "subscription", "backup", "AI allowance"],
          },
          { id: "help", title: "Help & contact", url: "/dashboard/hr/help", keywords: ["support", "email", "problem"] },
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

/** Pages that bring a lettings agency's records together. */
const LETTINGS_ITEMS: NavMainItem[] = [
  {
    id: "lettings",
    title: "Lettings today",
    icon: House,
    url: "/dashboard/hr/lettings",
    needs: "viewWork",
    keywords: ["dashboard", "overview", "move in"],
  },
  {
    id: "rent",
    title: "Rent & landlords",
    icon: Landmark,
    url: "/dashboard/hr/lettings/rent",
    needs: "viewWork",
    keywords: ["arrears", "client money", "statement", "pay landlords", "bank"],
  },
  {
    id: "safety",
    title: "Safety dates",
    icon: ShieldCheck,
    url: "/dashboard/hr/lettings/safety",
    needs: "viewWork",
    keywords: ["certificates", "gas", "EICR", "EPC", "compliance"],
  },
];

/** The pages for one industry, such as Properties and Tenancies for a lettings agency. */
function getWorkGroup(industry: string | null): NavGroup {
  const links = modulesFor(industry)
    .filter((module) => !module.hidden)
    .map((module) => ({
      group: module.group,
      link: {
        id: `work-${module.id}`,
        title: module.title,
        icon: module.icon,
        url: workUrl(module.id),
        needs: "viewWork",
        keywords: [module.one, ...module.kinds.map((kind) => kind.label)],
      } satisfies NavMainLinkItem,
    }));
  // An industry with many kinds of record keeps them under a few headings.
  const headings = [...new Set(links.flatMap(({ group }) => group ?? []))];
  return {
    id: 2,
    label: findIndustry(industry)?.label ?? "Your work",
    items: [
      ...(industry === "lettings" ? LETTINGS_ITEMS : []),
      ...headings.map(
        (heading): NavMainParentItem => ({
          id: `group-${heading}`,
          title: heading,
          icon: links.find(({ group }) => group === heading)?.link.icon,
          subItems: links.flatMap(({ group, link: { icon: _icon, ...link } }) => (group === heading ? [link] : [])),
        }),
      ),
      ...links.flatMap(({ group, link }) => (group ? [] : [link])),
      ...MONEY_ITEMS,
    ],
  };
}

/** Keeps only what this person can use, and drops sections left empty. */
export function getSidebarItems(permissions: Permissions, industry: string | null): NavGroup[] {
  const allowed = (item: NavItemBase) => {
    if (item.needs && !permissions[item.needs]) return false;
    if (item.industry && item.industry !== industry) return false;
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
