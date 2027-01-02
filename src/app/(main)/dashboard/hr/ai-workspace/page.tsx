import Link from "next/link";

import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  GraduationCap,
  ReceiptText,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { HrChat } from "../_components/hr-chat";
import { PageGuide } from "../_components/page-guide";

export const metadata: Metadata = { title: "AI workspace" };

const items = [
  {
    href: "/dashboard/hr/ai-workspace/compensation",
    title: "AI Compensation Planning",
    desc: "Model pay reviews, salary bands, increase budgets and approval scenarios.",
    icon: CircleDollarSign,
    tag: "Compensation",
  },
  {
    href: "/dashboard/hr/ai-workspace/market-pricing",
    title: "AI Market Pricing",
    desc: "Compare roles against UK salary benchmarks supplied by your team.",
    icon: Search,
    tag: "Benchmarking",
  },
  {
    href: "/dashboard/hr/ai-workspace/analytics",
    title: "Analytics Agent",
    desc: "Explore headcount, absence, turnover, workforce costs and trends.",
    icon: ChartNoAxesCombined,
    tag: "Workforce insights",
  },
  {
    href: "/dashboard/hr/ai-workspace/hrbp",
    title: "HRBP Agent",
    desc: "Prepare structured manager conversations, action plans and follow-ups.",
    icon: Users,
    tag: "Manager support",
  },
  {
    href: "/dashboard/hr/ai-workspace/recruiting",
    title: "Hiring helper",
    desc: "Open jobs, interviews and fair questions.",
    icon: Users,
    tag: "Hiring",
  },
  {
    href: "/dashboard/hr/ai-workspace/performance",
    title: "Review helper",
    desc: "Turn goals and check-ins into fair reviews.",
    icon: ChartNoAxesCombined,
    tag: "Performance",
  },
  {
    href: "/dashboard/hr/ai-workspace/learning",
    title: "Training helper",
    desc: "Overdue training, certificates and skill gaps.",
    icon: GraduationCap,
    tag: "Learning",
  },
  {
    href: "/dashboard/hr/ai-workspace/rota",
    title: "Rota helper",
    desc: "Cover, swaps and long hours.",
    icon: CalendarDays,
    tag: "Time",
  },
  {
    href: "/dashboard/hr/ai-workspace/payroll",
    title: "Payroll checker",
    desc: "Find problems before pay day.",
    icon: CircleDollarSign,
    tag: "Pay",
  },
  {
    href: "/dashboard/hr/ai-workspace/planning",
    title: "Planning helper",
    desc: "Compare the cost of different workforce plans.",
    icon: ChartNoAxesCombined,
    tag: "Planning",
  },
  {
    href: "/dashboard/hr/ai-workspace/spending",
    title: "Spending helper",
    desc: "Bills, budgets and contracts.",
    icon: ReceiptText,
    tag: "Finance",
  },
];

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-muted-foreground">Intelligence / AI Workspace</p>
        <h1 className="mt-1 text-3xl font-semibold">AI Workspace</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Specialist tools for people decisions, compensation strategy and workforce insight.
        </p>
        <PageGuide />
      </header>

      <HrChat agent="assistant" />

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <Link href={item.href} key={item.href} className="group">
              <Card className="h-full transition-colors hover:border-primary/60 hover:bg-muted/20">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="rounded-lg bg-muted p-3">
                      <Icon className="size-6" />
                    </div>
                    <ArrowUpRight className="size-5 text-muted-foreground transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
                  </div>
                  <CardTitle className="pt-2">{item.title}</CardTitle>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </CardHeader>
                <CardContent>
                  <Badge variant="secondary">{item.tag}</Badge>
                  <p className="mt-4 text-sm font-medium">
                    Open workspace <span aria-hidden="true">→</span>
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5" />
            Responsible use
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          The assistant only reads records the signed-in person is allowed to see. It cannot change anything without
          their approval. Decisions about hiring, pay, discipline or dismissal stay with a person, with documented
          reasons.
        </CardContent>
      </Card>
    </div>
  );
}
