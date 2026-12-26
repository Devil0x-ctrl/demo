"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  CircleDollarSign,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
];

export default function Page() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-muted-foreground">
          Intelligence / AI Workspace
        </p>
        <h1 className="mt-1 text-3xl font-semibold">AI Workspace</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Specialist tools for people decisions, compensation strategy and workforce insight.
        </p>
        <Badge variant="outline" className="mt-2">
          Interactive demo · no live AI provider connected
        </Badge>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              href={item.href}
              key={item.href}
              className="group"
            >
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
          Demo calculations use sample or manually entered data. No salary feed,
          live analytics database or AI model is connected. Sensitive employment
          decisions require human review, documented reasons and appropriate
          access controls.
        </CardContent>
      </Card>
    </div>
  );
}
