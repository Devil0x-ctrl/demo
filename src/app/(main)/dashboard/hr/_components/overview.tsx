"use client";

import Link from "next/link";

import { cn } from "cn";
import {
  ArrowUpRight,
  BrainCircuit,
  CalendarDays,
  CircleCheck,
  Clock3,
  PoundSterling,
  UserPlus,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { formatDate, formatMoneyWhole, formatTime, startOfWeek, toDateKey, todayKey } from "@/lib/hr/format";
import {
  approvedLeaveBetween,
  currentPayRate,
  getAttentionItems,
  isCurrentEmployee,
  timesheetHours,
} from "@/lib/hr/metrics";

import { HrCharts } from "./hr-charts";
import { useHr } from "./hr-provider";
import { EmptyState, PageHeader, StatGrid } from "./page-kit";
import { usePeople } from "./use-people";

export function Overview() {
  const { workspace, data, can } = useHr();
  const { nameOf } = usePeople();
  const today = todayKey();
  const week = startOfWeek(today);
  const current = data.employees.filter((person) => isCurrentEmployee(person));
  const attention = can.review
    ? getAttentionItems(data).filter((item) => can.manageHr || !item.id.startsWith("rtw"))
    : [];
  const todayShifts = data.shifts
    .filter((shift) => shift.status === "published" && toDateKey(new Date(shift.starts_at)) === today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const hours = data.timesheets
    .filter((row) => row.work_date >= week)
    .reduce((sum, row) => sum + timesheetHours(row), 0);
  const salaries = current.reduce(
    (sum, person) => sum + Number(currentPayRate(data, person.id)?.annual_salary ?? 0),
    0,
  );

  return (
    <>
      <PageHeader
        section={`${workspace.organisation.name} · ${formatDate(today)}`}
        title="People overview"
        description="Your workforce, time, pay and compliance in one place."
      >
        <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/ai-workspace">
          <BrainCircuit data-icon="inline-start" />
          Ask the AI assistant
        </Link>
        <Link className={buttonVariants()} href={can.manageHr ? "/dashboard/hr/employees" : "/dashboard/hr/leave"}>
          {can.manageHr ? <UserPlus data-icon="inline-start" /> : <CalendarDays data-icon="inline-start" />}
          {can.manageHr ? "Employees" : "Request leave"}
        </Link>
      </PageHeader>

      <StatGrid
        stats={[
          {
            label: "People",
            value: current.length,
            note: `${new Set(current.map((person) => person.department).filter(Boolean)).size} departments`,
            icon: Users,
          },
          {
            label: "Working today",
            value: todayShifts.length,
            note: `${approvedLeaveBetween(data, today, today).length} on approved leave`,
            icon: CalendarDays,
          },
          { label: "Hours this week", value: hours.toFixed(1), note: "From timesheets", icon: Clock3 },
          ...(can.viewPay
            ? [
                {
                  label: "Annual salaries",
                  value: formatMoneyWhole(salaries),
                  note: "Excludes hourly staff and employer costs",
                  icon: PoundSterling,
                },
              ]
            : []),
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
            <CardDescription>Worked out from your records just now</CardDescription>
          </CardHeader>
          <CardContent>
            {attention.length === 0 ? (
              <EmptyState title="Nothing waiting" description="You are up to date." icon={CircleCheck} />
            ) : (
              <ItemGroup>
                {attention.map((item) => (
                  <Item key={item.id} variant="outline" size="sm" render={<Link href={item.href} />}>
                    <ItemContent>
                      <ItemTitle>{item.title}</ItemTitle>
                      <ItemDescription>{item.detail}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      {item.urgent && <Badge variant="destructive">Urgent</Badge>}
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Today's shifts</CardTitle>
            <CardDescription>Published shifts, UK time</CardDescription>
            <CardAction>
              <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href="/dashboard/hr/rota">
                Open rota
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            {todayShifts.length === 0 ? (
              <EmptyState title="No shifts today" description="Published shifts for today appear here." />
            ) : (
              <ItemGroup>
                {todayShifts.slice(0, 6).map((shift) => (
                  <Item key={shift.id} variant="outline" size="sm">
                    <ItemContent>
                      <ItemTitle>{nameOf(shift.employee_id)}</ItemTitle>
                      <ItemDescription>{shift.location ?? shift.role_title}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      {formatTime(shift.starts_at)}–{formatTime(shift.ends_at)}
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            )}
          </CardContent>
        </Card>
      </div>

      {can.review && <HrCharts />}
    </>
  );
}
