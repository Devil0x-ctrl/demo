"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { ArrowUpRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatDate, formatMoneyWhole } from "@/lib/hr/format";
import { headcountTrend, monthlyInvoiced, monthlyLeave, weeklyHours } from "@/lib/hr/metrics";
import type { HrData } from "@/lib/hr/types";

import { plural, shortMonth } from "../hr-charts";
import { useHr } from "../hr-provider";

interface Column {
  id: string;
  /** Under the bar. */
  short: string;
  /** Read out, and shown above when chosen. */
  period: string;
  value: number;
  /** The part of the value still waiting for someone. */
  waiting?: number;
}

interface Trend {
  id: string;
  label: string;
  columns: Column[];
  show: (value: number) => string;
  about: string;
}

const MONTHS = 8;

function findTrends(data: HrData, canSeeMoney: boolean): Trend[] {
  const month = (row: { month: string }) => ({ id: row.month, short: shortMonth(row.month), period: row.month });
  return [
    {
      id: "hours",
      label: "Hours",
      about: "From timesheets, by week",
      show: (value) => plural(value, "hour"),
      columns: weeklyHours(data).map((row) => ({
        id: row.from,
        short: row.week,
        period: `Week from ${formatDate(row.from)}`,
        value: row.approved + row.waiting,
        waiting: row.waiting,
      })),
    },
    {
      id: "people",
      label: "People",
      about: "Employed at the end of each month",
      show: (value) => plural(value, "person", "people"),
      columns: headcountTrend(data, MONTHS).map((row) => ({ ...month(row), value: row.headcount })),
    },
    {
      id: "leave",
      label: "Leave",
      about: "Approved working days off, by month",
      show: (value) => plural(value, "day"),
      columns: monthlyLeave(data, MONTHS).map((row) => ({ ...month(row), value: row.days })),
    },
    ...(canSeeMoney
      ? [
          {
            id: "invoiced",
            label: "Invoiced",
            about: "By invoice date, before VAT",
            show: formatMoneyWhole,
            columns: monthlyInvoiced(data, MONTHS).map((row) => ({ ...month(row), value: row.amount })),
          },
        ]
      : []),
  ];
}

/** One chart, several questions. Press any bar to read its figure. */
export function TrendPanel() {
  const { data, can } = useHr();
  const trends = findTrends(data, can.finance);
  const [trendId, setTrendId] = useState(trends[0].id);
  const [chosen, setChosen] = useState<string | null>(null);
  const trend = trends.find((row) => row.id === trendId) ?? trends[0];
  const { columns, show } = trend;
  const top = Math.max(...columns.map((column) => column.value), 1);
  // Opens on the latest one with something in it, so a Monday morning does not start at nought.
  const latest = columns.findLast((column) => column.value > 0) ?? columns[columns.length - 1];
  const current = columns.find((column) => column.id === chosen) ?? latest;
  const before = columns[columns.indexOf(current) - 1];
  const change = before ? Math.round((current.value - before.value) * 10) / 10 : 0;

  const less = trend.id === "invoiced" ? "less" : "fewer";
  let comparison = "The first one shown";
  if (before && change === 0) comparison = "The same as the one before";
  else if (before) comparison = `${show(Math.abs(change))} ${change > 0 ? "more" : less} than before`;

  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle>How things are going</CardTitle>
        <CardDescription>{trend.about}</CardDescription>
        <CardAction>
          <Link
            className={cn(buttonVariants({ size: "icon-sm", variant: "ghost" }))}
            href="/dashboard/hr/reports"
            aria-label="Open all reports"
          >
            <ArrowUpRight />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <p aria-live="polite">
            <span className="text-muted-foreground block text-sm">{current.period}</span>
            <span className="studio-figure block">{show(current.value)}</span>
            <span className="text-muted-foreground block text-sm">
              {comparison}
              {current.waiting ? `. ${show(current.waiting)} to approve` : ""}
            </span>
          </p>
          <ToggleGroup
            aria-label="What to show"
            className="studio-switch"
            value={[trend.id]}
            onValueChange={(value: string[]) => {
              if (!value[0]) return;
              setTrendId(value[0]);
              setChosen(null);
            }}
          >
            {trends.map((row) => (
              <ToggleGroupItem key={row.id} value={row.id}>
                {row.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <ul className="studio-bars" aria-label={trend.about}>
          {columns.map((column, index) => {
            const height = column.value > 0 ? Math.max(3, (column.value / top) * 100) : 0;
            const waiting = column.waiting && column.value > 0 ? (column.waiting / column.value) * 100 : 0;
            return (
              <li key={column.id}>
                <button
                  type="button"
                  aria-pressed={column.id === current.id}
                  aria-label={`${column.period}: ${show(column.value)}`}
                  onClick={() => setChosen(column.id)}
                  onPointerEnter={(event) => event.pointerType === "mouse" && setChosen(column.id)}
                >
                  <span className="studio-track">
                    <span className="studio-bar" style={{ height: `${height}%` }}>
                      {waiting > 0 && <span className="studio-waiting" style={{ height: `${waiting}%` }} />}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "text-muted-foreground text-xs whitespace-nowrap",
                      // Eight dates do not fit across a phone.
                      (columns.length - 1 - index) % 2 === 1 && "max-sm:invisible",
                    )}
                  >
                    {column.short}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
