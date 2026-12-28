"use client";

import { useState } from "react";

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
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { formatDate, formatMoneyWhole, formatTime } from "@/lib/hr/format";
import { approvedLeaveBetween } from "@/lib/hr/metrics";

import { GettingStarted } from "./getting-started";
import { HrCharts, plural } from "./hr-charts";
import { useHr } from "./hr-provider";
import { IndustryHome } from "./industry-home";
import { EmptyState, PageHeader, StatGrid } from "./page-kit";
import { greeting, useHome } from "./use-home";
import { usePeople } from "./use-people";

const QUICK_ACTIONS = [
  { label: "Request leave", href: "/dashboard/hr/leave", icon: CalendarDays },
  { label: "Clock in or record hours", href: "/dashboard/hr/attendance", icon: Clock3 },
  { label: "Claim an expense", href: "/dashboard/hr/expenses", icon: PoundSterling },
  { label: "See the rota", href: "/dashboard/hr/rota", icon: Users },
];

/** The most pressing ones. The rest are one click away. */
const FIRST_ITEMS = 6;

export function Overview() {
  const { workspace, data, can } = useHr();
  const { nameOf } = usePeople();
  const [showAll, setShowAll] = useState(false);
  const { today, current, attention, todayShifts, hours, salaries } = useHome();

  return (
    <>
      <PageHeader
        section={`${workspace.organisation.name} · ${formatDate(today)}`}
        title={`${greeting()}, ${workspace.user.name.split(" ")[0]}`}
        description={can.review ? "Here is what needs you today." : "What would you like to do?"}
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

      <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
        {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
          <Link key={href} className={cn(buttonVariants({ variant: "outline" }))} href={href}>
            <Icon data-icon="inline-start" />
            {label}
          </Link>
        ))}
      </nav>

      <IndustryHome />

      {can.manageHr && <GettingStarted />}

      <StatGrid
        stats={[
          {
            label: "People",
            value: current.length,
            note: plural(new Set(current.map((person) => person.department).filter(Boolean)).size, "department"),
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
                {(showAll ? attention : attention.slice(0, FIRST_ITEMS)).map((item) => (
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
            {attention.length > FIRST_ITEMS && (
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Show fewer" : `Show all ${attention.length}`}
              </Button>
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
