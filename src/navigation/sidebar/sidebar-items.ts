import {
  Banknote,
  BrainCircuit,
  BriefcaseBusiness,
  CalendarDays,
  ChartBar,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  ContactRound,
  FileText,
  Gift,
  LayoutDashboard,
  type LucideIcon,
  PlugZap,
  Search,
  Settings2,
  ShieldCheck,
  Target,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

export type NavBadge = "new" | "updated" | "soon";
export interface NavSubItem {
  id: string;
  title: string;
  url: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}
interface NavItemBase {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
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
    label: "WORKSPACE",
    items: [
      { id: "overview", title: "Overview", url: "/dashboard/hr", icon: LayoutDashboard },
      { id: "employees", title: "Employees", url: "/dashboard/hr/employees", icon: Users },
      {
        id: "workforce",
        title: "Workforce",
        icon: CalendarDays,
        subItems: [
          { id: "rota", title: "Rota & scheduling", url: "/dashboard/hr/rota", icon: CalendarDays },
          { id: "attendance", title: "Attendance & timesheets", url: "/dashboard/hr/attendance", icon: Clock3 },
          { id: "shifts", title: "Shifts", url: "/dashboard/hr/shifts", icon: ClipboardCheck },
          { id: "leave", title: "Leave & absence", url: "/dashboard/hr/leave", icon: BriefcaseBusiness },
        ],
      },
      { id: "onboarding", title: "Onboarding & offboarding", url: "/dashboard/hr/onboarding", icon: UserPlus },
      { id: "performance", title: "Performance & goals", url: "/dashboard/hr/performance", icon: Target },
      { id: "benefits", title: "Benefits & rewards", url: "/dashboard/hr/benefits", icon: Gift },
    ],
  },
  {
    id: 2,
    label: "PAY & BENEFITS",
    items: [
      { id: "payroll", title: "Payroll", url: "/dashboard/hr/payroll", icon: Wallet },
      { id: "wages", title: "Pay rates", url: "/dashboard/hr/pay-rates", icon: Banknote },
      { id: "expenses", title: "Expenses", url: "/dashboard/hr/expenses", icon: FileText },
    ],
  },
  {
    id: 3,
    label: "PEOPLE & COMPLIANCE",
    items: [
      { id: "recruitment", title: "Recruitment", url: "/dashboard/hr/recruitment", icon: ContactRound },
      { id: "documents", title: "Documents & contracts", url: "/dashboard/hr/documents", icon: FileText },
      { id: "policies", title: "UK HR policies", url: "/dashboard/hr/policies", icon: ClipboardCheck },
      {
        id: "visa-status",
        title: "Visa & right to work",
        url: "/dashboard/hr/visa-status",
        icon: ShieldCheck,
        badge: "updated",
      },
      { id: "reports", title: "Reports", url: "/dashboard/hr/reports", icon: ChartBar },
    ],
  },
  {
    id: 4,
    label: "AI & INSIGHTS",
    items: [
      {
        id: "ai-workspace",
        title: "AI Workspace",
        url: "/dashboard/hr/ai-workspace",
        icon: BrainCircuit,
        badge: "new",
      },
      {
        id: "ai-compensation",
        title: "AI Compensation Planning",
        url: "/dashboard/hr/ai-workspace/compensation",
        icon: CircleDollarSign,
      },
      {
        id: "ai-market-pricing",
        title: "AI Market Pricing",
        url: "/dashboard/hr/ai-workspace/market-pricing",
        icon: Search,
      },
      {
        id: "ai-analytics",
        title: "Analytics Agent",
        url: "/dashboard/hr/ai-workspace/analytics",
        icon: ChartNoAxesCombined,
      },
      { id: "ai-hrbp", title: "HRBP Agent", url: "/dashboard/hr/ai-workspace/hrbp", icon: Users },
    ],
  },
  {
    id: 5,
    label: "INTEGRATIONS & ADMIN",
    items: [
      { id: "integrations", title: "Integrations", url: "/dashboard/hr/integrations", icon: PlugZap },
      { id: "settings", title: "Company settings", url: "/dashboard/hr/settings", icon: Settings2 },
      { id: "users", title: "Access & roles", url: "/dashboard/hr/access", icon: UserRound },
    ],
  },
];
