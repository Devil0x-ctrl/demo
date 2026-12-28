"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { getDecisions, withoutDecisions } from "@/lib/hr/decisions";
import { formatMoneyWhole, formatTime } from "@/lib/hr/format";
import { invoiceBalance } from "@/lib/hr/invoice";

import { GettingStarted } from "../getting-started";
import { HrCharts, plural } from "../hr-charts";
import { useHr } from "../hr-provider";
import { IndustryHome } from "../industry-home";
import { useHome } from "../use-home";
import { usePeople } from "../use-people";
import { DecisionCard, FocusPanel } from "./decision-card";
import { MyDay } from "./my-day";

const FIRST_ITEMS = 5;

export function FocusHome() {
  const { data, can, ownEmployeeId } = useHr();
  const { nameOf } = usePeople();
  const decisions = getDecisions(data, can, ownEmployeeId);
  const { current, attention, todayShifts, hours, salaries } = useHome(withoutDecisions(data, decisions));
  /** Put off for now, in the order they were put off. */
  const [later, setLater] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);

  // Put-off decisions go to the back, so the rest come first and nothing drops out of sight.
  const queue = [...decisions].sort((a, b) => later.indexOf(a.id) - later.indexOf(b.id));
  const decision = queue[0];
  // Every card after the one the page opened with arrived because of a press.
  const [firstId] = useState(decision?.id);
  const isReviewer = can.review || can.reviewExpenses || can.reviewTimesheets;
  const unpaid = data.invoices
    .filter((invoice) => invoice.status === "issued")
    .reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const figures = [
    isReviewer && { value: String(current.length), label: current.length === 1 ? "person" : "people" },
    { value: String(todayShifts.length), label: isReviewer ? "working today" : "shifts today" },
    { value: hours.toFixed(1), label: "hours this week" },
    can.finance && { value: formatMoneyWhole(unpaid), label: "waiting to be paid" },
    can.viewPay && { value: formatMoneyWhole(salaries), label: "yearly salaries" },
  ].filter((figure) => figure !== false);

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-col gap-10 pt-2 md:pt-8">
        <FocusPanel behind={decision ? queue.length - 1 : 0}>
          {decision ? (
            <DecisionCard
              key={`${decision.id}-${later.length}`}
              decision={decision}
              count={queue.length}
              isNext={decision.id !== firstId || later.length > 0}
              onLater={() => setLater([...later.filter((id) => id !== decision.id), decision.id])}
            />
          ) : (
            <MyDay isReviewer={isReviewer} />
          )}
        </FocusPanel>
        <dl className="text-muted-foreground flex flex-wrap justify-center gap-x-12 gap-y-3 text-center">
          {figures.map(({ value, label }) => (
            <div key={label} className="flex items-baseline gap-1.5">
              <dt className="order-2">{label}</dt>
              <dd className="text-foreground font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {(attention.length > 0 || todayShifts.length > 0) && (
        <div
          className={cn(
            "mx-auto grid w-full gap-x-16 gap-y-12",
            attention.length > 0 && todayShifts.length > 0 ? "max-w-5xl lg:grid-cols-2" : "max-w-205",
          )}
        >
          {attention.length > 0 && (
            <section aria-labelledby="also-title">
              <h2 id="also-title" className="text-2xl font-semibold tracking-tight">
                Also needs you
              </h2>
              <ul className="mt-3 divide-y">
                {(showAll ? attention : attention.slice(0, FIRST_ITEMS)).map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="group flex items-center justify-between gap-4 py-4">
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 text-base font-medium underline-offset-4 group-hover:underline">
                          {item.title}
                          {item.urgent && <Badge variant="destructive">Urgent</Badge>}
                        </span>
                        <span className="text-muted-foreground block">{item.detail}</span>
                      </span>
                      <ArrowRight className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              {attention.length > FIRST_ITEMS && (
                <Button variant="secondary" className="mt-3" onClick={() => setShowAll(!showAll)}>
                  {showAll ? "Show fewer" : `Show all ${attention.length}`}
                </Button>
              )}
            </section>
          )}
          {todayShifts.length > 0 && (
            <section aria-labelledby="today-title">
              <h2 id="today-title" className="text-2xl font-semibold tracking-tight">
                Working today
              </h2>
              <ul className="mt-3 divide-y">
                {todayShifts.slice(0, FIRST_ITEMS).map((shift) => (
                  <li key={shift.id} className="flex items-center justify-between gap-4 py-4">
                    <span className="min-w-0">
                      <span className="block text-base font-medium">{nameOf(shift.employee_id)}</span>
                      <span className="text-muted-foreground block">{shift.location ?? shift.role_title}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatTime(shift.starts_at)}–{formatTime(shift.ends_at)}
                    </span>
                  </li>
                ))}
              </ul>
              <Link className={cn(buttonVariants({ variant: "secondary" }), "mt-3")} href="/dashboard/hr/rota">
                {todayShifts.length > FIRST_ITEMS ? `See all ${plural(todayShifts.length, "shift")}` : "Open the rota"}
              </Link>
            </section>
          )}
        </div>
      )}

      <div className="flex flex-col gap-6">
        <IndustryHome />
        {can.manageHr && <GettingStarted />}
        {can.review && <HrCharts />}
      </div>
    </div>
  );
}
