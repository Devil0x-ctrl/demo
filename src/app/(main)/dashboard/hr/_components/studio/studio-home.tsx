"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import {
  ArrowRight,
  CalendarDays,
  CircleCheck,
  Clock3,
  type LucideIcon,
  Moon,
  PoundSterling,
  ReceiptText,
  Sun,
  UserPlus,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatMoneyWhole, formatTime } from "@/lib/hr/format";
import { invoiceBalance } from "@/lib/hr/invoice";
import { approvedLeaveBetween } from "@/lib/hr/metrics";

import { GettingStarted } from "../getting-started";
import { useHr } from "../hr-provider";
import { IndustryHome } from "../industry-home";
import { EmptyState } from "../page-kit";
import { useClock } from "../use-clock";
import { greeting, useHome } from "../use-home";
import { AskPanel } from "./ask-panel";
import { TrendPanel } from "./trend-panel";
import { WeekPlan } from "./week-plan";
import { WhoIsIn } from "./who-is-in";

const FIRST_ITEMS = 5;

interface Figure {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  href: string;
}

function NeedsYou({ attention }: Readonly<{ attention: ReturnType<typeof useHome>["attention"] }>) {
  const [showAll, setShowAll] = useState(false);
  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle>Needs you</CardTitle>
        <CardDescription>Worked out from your records just now</CardDescription>
        {attention.length > 0 && (
          <CardAction>
            <Badge className="tabular-nums">{attention.length}</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        {attention.length === 0 ? (
          <EmptyState title="Nothing waiting" description="You are up to date." icon={CircleCheck} />
        ) : (
          <ul
            // The long list scrolls here, so the panel beside it keeps its shape.
            className={cn("-my-1 divide-y", showAll && "max-h-104 overflow-y-auto pr-1")}
          >
            {(showAll ? attention : attention.slice(0, FIRST_ITEMS)).map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="group flex items-center gap-3 rounded-lg py-3 outline-none">
                  <span className="studio-dot" data-urgent={item.urgent || undefined} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium underline-offset-4 group-hover:underline group-focus-visible:underline">
                      {item.title}
                      {item.urgent && <span className="sr-only">, urgent</span>}
                    </span>
                    <span className="text-muted-foreground block text-sm">{item.detail}</span>
                  </span>
                  <ArrowRight className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {attention.length > FIRST_ITEMS && (
          <Button variant="secondary" size="sm" className="mt-auto w-fit" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer" : `Show all ${attention.length}`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** Everything someone needs at the start of the day, on panels that each answer one question. */
export function StudioHome() {
  const { workspace, data, can, ownEmployeeId } = useHr();
  const { today, current, attention, todayShifts, hours, salaries } = useHome();
  const { openClock, clockIn, clockOut } = useClock();
  const hello = greeting();
  const DayIcon = hello === "Good evening" ? Moon : Sun;
  const unpaid = data.invoices
    .filter((invoice) => invoice.status === "issued")
    .reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const off = approvedLeaveBetween(data, today, today).length;

  const figures: Figure[] = [
    can.review && {
      label: "People",
      value: String(current.length),
      note: `${off} off today`,
      icon: Users,
      href: "/dashboard/hr/employees",
    },
    {
      label: can.review ? "Working today" : "Your shifts today",
      value: String(todayShifts.length),
      note: "Published shifts",
      icon: CalendarDays,
      href: "/dashboard/hr/rota",
    },
    {
      label: "Hours this week",
      value: hours.toFixed(1),
      note: "From timesheets",
      icon: Clock3,
      href: "/dashboard/hr/attendance",
    },
    can.finance && {
      label: "Waiting to be paid",
      value: formatMoneyWhole(unpaid),
      note: "Unpaid invoices",
      icon: ReceiptText,
      href: "/dashboard/hr/invoices",
    },
    can.viewPay &&
      !can.finance && {
        label: "Yearly salaries",
        value: formatMoneyWhole(salaries),
        note: "Salaried staff only",
        icon: PoundSterling,
        href: "/dashboard/hr/reports",
      },
  ].filter((figure) => figure !== false);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-muted-foreground">
            {hello}, {workspace.user.name.split(" ")[0]}
          </p>
          <h1 className="studio-date flex items-center gap-3">
            <DayIcon className="size-7 shrink-0 max-sm:hidden" strokeWidth={1.75} aria-hidden="true" />
            {formatDate(today, { weekday: "long", day: "numeric", month: "long" })}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {ownEmployeeId && (
            <Button variant="outline" onClick={() => void (openClock ? clockOut() : clockIn())}>
              <Clock3 data-icon="inline-start" />
              {openClock ? `Clock out (in since ${formatTime(openClock.clock_in)})` : "Clock in"}
            </Button>
          )}
          <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/expenses">
            <PoundSterling data-icon="inline-start" />
            Claim an expense
          </Link>
          <Link className={buttonVariants()} href={can.manageHr ? "/dashboard/hr/employees" : "/dashboard/hr/leave"}>
            {can.manageHr ? <UserPlus data-icon="inline-start" /> : <CalendarDays data-icon="inline-start" />}
            {can.manageHr ? "Employees" : "Request leave"}
          </Link>
        </div>
      </header>

      <ul className="studio-figures" aria-label="Summary">
        {figures.map(({ label, value, note, icon: Icon, href }) => (
          <li key={label}>
            <Link href={href}>
              <span className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground text-sm">{label}</span>
                <Icon className="text-muted-foreground size-4" aria-hidden="true" />
              </span>
              <span className="studio-number">{value}</span>
              <span className="text-muted-foreground text-sm">{note}</span>
            </Link>
          </li>
        ))}
      </ul>

      {can.review ? (
        <>
          <div className="studio-split">
            <TrendPanel />
            <NeedsYou attention={attention} />
          </div>
          <AskPanel />
          <div className="studio-split">
            <WeekPlan />
            <WhoIsIn />
          </div>
        </>
      ) : (
        <>
          <AskPanel />
          <div className="studio-split">
            <WeekPlan />
            <NeedsYou attention={attention} />
          </div>
        </>
      )}

      <IndustryHome />
      {can.manageHr && <GettingStarted />}
    </>
  );
}
