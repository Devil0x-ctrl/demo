"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { departmentSummary, headcountTrend } from "@/lib/hr/metrics";

import { useHr } from "./hr-provider";

const headcountConfig = { headcount: { label: "Headcount", color: "var(--primary)" } } satisfies ChartConfig;
const departmentConfig = { people: { label: "People", color: "var(--primary)" } } satisfies ChartConfig;

export function HrCharts() {
  const { data } = useHr();
  return (
    <section aria-label="Charts" className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Headcount</CardTitle>
          <CardDescription>Employees at the end of each month</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={headcountConfig} className="aspect-auto h-64 w-full">
            <AreaChart accessibilityLayer data={headcountTrend(data)} margin={{ left: -20, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area
                dataKey="headcount"
                stroke="var(--color-headcount)"
                strokeWidth={2}
                fill="var(--color-headcount)"
                fillOpacity={0.12}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>People by department</CardTitle>
          <CardDescription>Current employees</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={departmentConfig} className="aspect-auto h-64 w-full">
            <BarChart accessibilityLayer data={departmentSummary(data)} layout="vertical" margin={{ right: 16 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="department" width={96} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="people" fill="var(--color-people)" radius={4} barSize={24} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </section>
  );
}
