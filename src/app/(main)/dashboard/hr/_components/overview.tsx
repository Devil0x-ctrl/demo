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
import { getServiceReviews } from "@/lib/hr/employer-check";
import { addDays, formatDate, formatMoneyWhole, formatTime, startOfWeek, toDateKey, todayKey } from "@/lib/hr/format";
import { isOverdue } from "@/lib/hr/invoice";
import {
  approvedLeaveBetween,
  currentPayRate,
  getAttentionItems,
  isCurrentEmployee,
  timesheetHours,
} from "@/lib/hr/metrics";
import { findIssues, managedModules, workUrl } from "@/lib/hr/work";

import { GettingStarted } from "./getting-started";
import { HrCharts } from "./hr-charts";
import { useHr } from "./hr-provider";
import { IndustryHome } from "./industry-home";
import { EmptyState, PageHeader, StatGrid } from "./page-kit";
import { usePeople } from "./use-people";

const QUICK_ACTIONS = [
  { label: "Request leave", href: "/dashboard/hr/leave", icon: CalendarDays },
  { label: "Clock in or record hours", href: "/dashboard/hr/attendance", icon: Clock3 },
  { label: "Claim an expense", href: "/dashboard/hr/expenses", icon: PoundSterling },
  { label: "See the rota", href: "/dashboard/hr/rota", icon: Users },
];

/** The most pressing ones. The rest are one click away. */
const FIRST_ITEMS = 6;

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(),
  );
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export function Overview() {
  const { workspace, data, can } = useHr();
  const { nameOf } = usePeople();
  const [showAll, setShowAll] = useState(false);
  const today = todayKey();
  const week = startOfWeek(today);
  const current = data.employees.filter((person) => isCurrentEmployee(person));
  const attention = can.review
    ? getAttentionItems(data).filter((item) => can.manageHr || !item.id.startsWith("rtw"))
    : [];
  const reviewsDue = can.manageHr ? getServiceReviews(data).filter(({ daysLeft }) => daysLeft <= 30).length : 0;
  if (reviewsDue > 0) {
    attention.unshift({
      id: "six-month-reviews",
      title: `${reviewsDue} six-month ${reviewsDue === 1 ? "review" : "reviews"} due`,
      detail: "UK employer check",
      href: "/dashboard/hr/employer-check",
      urgent: true,
    });
  }
  const lateInvoices = can.finance ? data.invoices.filter((invoice) => isOverdue(invoice)).length : 0;
  if (lateInvoices > 0) {
    attention.push({
      id: "late-invoices",
      title: `${lateInvoices} ${lateInvoices === 1 ? "invoice" : "invoices"} overdue`,
      detail: "Invoices",
      href: "/dashboard/hr/invoices",
      urgent: false,
    });
  }
  const renewals = can.manageHr
    ? data.company_records.filter((record) => record.expires_on && record.expires_on <= addDays(today, 30)).length
    : 0;
  if (renewals > 0) {
    attention.push({
      id: "renewals",
      title: `${renewals} ${renewals === 1 ? "renewal" : "renewals"} due`,
      detail: "Licences & insurance",
      href: "/dashboard/hr/company-records",
      urgent: true,
    });
  }
  if (can.viewWork) {
    const issues = findIssues(data, managedModules(workspace.organisation.industry, can));
    attention.push(
      ...issues.slice(0, 8).map((issue) => ({
        id: `work-${issue.record.id}-${issue.title}`,
        title: issue.title,
        detail: `${issue.module.title} · ${issue.record.title}${issue.record.employee_id ? ` · ${nameOf(issue.record.employee_id)}` : ""}`,
        href: workUrl(issue.module.id, issue.record.id),
        urgent: issue.level === "urgent",
      })),
    );
    const readyToInvoice = data.proposals.filter((row) => row.status === "accepted" && row.invoiced_percent === 0);
    if (can.finance && readyToInvoice.length > 0) {
      attention.push({
        id: "accepted-proposals",
        title: `${readyToInvoice.length} accepted ${readyToInvoice.length === 1 ? "proposal" : "proposals"} to invoice`,
        detail: "Proposals",
        href: "/dashboard/hr/proposals",
        urgent: false,
      });
    }
    attention.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }
  const openSurveys = data.surveys.filter(
    (survey) =>
      survey.status === "open" &&
      survey.closes_on >= today &&
      !data.survey_participation.some((row) => row.survey_id === survey.id),
  );
  attention.push(
    ...openSurveys.map((survey) => ({
      id: `survey-${survey.id}`,
      title: survey.title,
      detail: "Survey to answer, without your name",
      href: "/dashboard/hr/surveys",
      urgent: false,
    })),
  );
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
        title={`${greeting()}${workspace.mode === "live" ? `, ${workspace.user.name.split(" ")[0]}` : ""}`}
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
