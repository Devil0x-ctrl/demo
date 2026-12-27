"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate, formatMoneyWhole, todayKey } from "@/lib/hr/format";
import { PLANS, type Plan, workforcePlan } from "@/lib/hr/planning";

import { CHART_BLUE, ChartTip } from "../../_components/chart-card";
import { AXIS, shortMoney, shortMonth } from "../../_components/hr-charts";
import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid } from "../../_components/page-kit";

const config = { cost: { label: "Monthly cost (£)", theme: CHART_BLUE } } satisfies ChartConfig;

export function WorkforcePlanView() {
  const { data, can } = useHr();
  const [plan, setPlan] = useState<Plan>("expected");
  const [extra, setExtra] = useState("20");
  if (!can.manageHr || !can.viewPay) {
    return (
      <EmptyState title="The workforce plan is private" description="Owners, administrators and HR can open it." />
    );
  }

  const percent = Math.min(100, Math.max(0, Number(extra) || 0));
  const today = todayKey();
  const plans = PLANS.map((option) => {
    const months = workforcePlan(data, option.value, percent, today);
    return { ...option, months, total: months.reduce((sum, month) => sum + month.cost, 0) };
  });
  const chosen = plans.find((option) => option.value === plan) ?? plans[0];
  const points = chosen.months.map((month) => ({
    month: formatDate(month.month, { month: "short", year: "numeric" }),
    cost: month.cost,
    people: month.people,
  }));
  const difference = chosen.total - plans[0].total;

  return (
    <>
      <PageHeader
        section="Planning"
        title="Workforce plan"
        description="How many people you will have, and what they will cost, over the next 12 months."
      >
        <Link className={cn(buttonVariants())} href="/dashboard/hr/work/planned_roles">
          Add or change planned roles
        </Link>
      </PageHeader>
      <StatGrid
        stats={[
          { label: "People now", value: chosen.months[0].people },
          { label: "People in 12 months", value: chosen.months[11].people },
          {
            label: "Cost over 12 months",
            value: formatMoneyWhole(chosen.total),
            note: "Salaried staff and planned roles",
          },
          {
            label: "Compared with expected",
            value: `${difference > 0 ? "+" : ""}${formatMoneyWhole(difference)}`,
            note: `${chosen.label} plan`,
          },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle>{chosen.label} plan</CardTitle>
          <CardDescription>Monthly cost, including the extra percentage</CardDescription>
          <CardAction className="flex flex-wrap justify-end gap-1">
            {plans.map((option) => (
              <Button
                key={option.value}
                size="sm"
                variant={plan === option.value ? "secondary" : "ghost"}
                aria-pressed={plan === option.value}
                onClick={() => setPlan(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <ChartContainer config={config} className="aspect-auto h-64 w-full">
            <BarChart accessibilityLayer data={points} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickFormatter={shortMonth} {...AXIS} />
              <YAxis width={56} {...AXIS} tickFormatter={shortMoney} />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.6 }}
                content={
                  <ChartTip<(typeof points)[number]>
                    read={(point) => ({
                      title: point.month,
                      lines: [
                        ["Cost", formatMoneyWhole(point.cost)],
                        ["People", String(point.people)],
                      ],
                    })}
                  />
                }
              />
              <Bar
                dataKey="cost"
                fill="var(--color-cost)"
                maxBarSize={24}
                radius={[4, 4, 0, 0]}
                animationDuration={450}
              />
            </BarChart>
          </ChartContainer>
          <Field className="max-w-xs">
            <FieldLabel htmlFor="extra">Extra cost on top of pay (%)</FieldLabel>
            <Input
              id="extra"
              type="number"
              min={0}
              max={100}
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
            />
            <FieldDescription>
              Covers employer National Insurance, pension and other costs. 20% is only a starting point, so ask your
              accountant for yours. Hourly staff are counted as people but not in the cost.
            </FieldDescription>
          </Field>
        </CardContent>
      </Card>
    </>
  );
}
