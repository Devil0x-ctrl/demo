"use client";

import { useState } from "react";

import { Area, AreaChart, Bar, BarChart, BarStack, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";

import { type ChartConfig, ChartTooltip } from "@/components/ui/chart";
import { formatDate, formatMoney, formatMoneyWhole } from "@/lib/hr/format";
import { departmentSummary, headcountTrend, monthlyInvoiced, monthlyLeave, weeklyHours } from "@/lib/hr/metrics";

import { CHART_BLUE, CHART_ORANGE, ChartCard, ChartTip, PeriodPicker } from "./chart-card";
import { useHr } from "./hr-provider";

const MONTHS = [
  { value: 6, label: "6 months" },
  { value: 12, label: "1 year" },
];
/** Long enough to see the change, short enough not to wait for it. */
const MOTION = { animationDuration: 450, animationEasing: "ease-out" } as const;
export const CURSOR = { fill: "var(--muted)", opacity: 0.6 };
export const AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  tick: { fill: "var(--muted-foreground)" },
} as const;
export const COLUMN = { maxBarSize: 24, radius: [4, 4, 0, 0] as [number, number, number, number], ...MOTION };

const number = (value: number) => value.toLocaleString("en-GB", { maximumFractionDigits: 1 });
export const plural = (count: number, one: string, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`;
const signed = (value: number) => `${value > 0 ? "+" : ""}${number(value)}`;
/** "Jul 2026" becomes "Jul" under the chart. The tooltip and table keep the year. */
export const shortMonth = (month: string) => month.split(" ")[0];
/** Axis labels stay short. The exact amount is in the tooltip and the table. */
export const shortMoney = (value: number) =>
  Math.abs(value) >= 10_000 ? `£${number(value / 1000)}K` : formatMoneyWhole(value);

const headcountConfig = { headcount: { label: "People", theme: CHART_BLUE } } satisfies ChartConfig;

export function HeadcountChart() {
  const { data } = useHr();
  const [months, setMonths] = useState(6);
  const rows = headcountTrend(data, months);
  const now = rows[rows.length - 1].headcount;
  const change = now - rows[0].headcount;
  return (
    <ChartCard
      title="Headcount"
      description="People employed at the end of each month"
      headline={plural(now, "person", "people")}
      note={change === 0 ? `Same as ${rows[0].month}` : `${signed(change)} since ${rows[0].month}`}
      config={headcountConfig}
      columns={["Month", "People", "Started", "Left"]}
      rows={rows.map((row) => [row.month, row.headcount, row.starters, row.leavers])}
      isEmpty={data.employees.length === 0}
      controls={<PeriodPicker label="Period" value={months} options={MONTHS} onChange={setMonths} />}
    >
      <AreaChart accessibilityLayer data={rows} margin={{ left: 0, right: 16, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickFormatter={shortMonth} minTickGap={4} {...AXIS} />
        <YAxis allowDecimals={false} width={32} {...AXIS} />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={
            <ChartTip<(typeof rows)[number]>
              read={(row) => ({
                title: row.month,
                lines: [
                  ["People", number(row.headcount)],
                  ["Started", number(row.starters)],
                  ["Left", number(row.leavers)],
                ],
              })}
            />
          }
        />
        <Area
          dataKey="headcount"
          type="linear"
          stroke="var(--color-headcount)"
          strokeWidth={2}
          strokeLinejoin="round"
          fill="var(--color-headcount)"
          fillOpacity={0.1}
          dot={false}
          activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
          {...MOTION}
        />
      </AreaChart>
    </ChartCard>
  );
}

const hoursConfig = {
  approved: { label: "Approved", theme: CHART_BLUE },
  waiting: { label: "Waiting for approval", theme: CHART_ORANGE },
} satisfies ChartConfig;

export function HoursChart() {
  const { data } = useHr();
  const rows = weeklyHours(data);
  const total = (row: (typeof rows)[number]) => row.approved + row.waiting;
  const thisWeek = rows[rows.length - 1];
  const lastWeek = rows[rows.length - 2];
  return (
    <ChartCard
      title="Hours worked"
      description="From timesheets, by week starting Monday"
      headline={plural(total(thisWeek), "hour")}
      note={`this week, ${number(total(lastWeek))} last week`}
      config={hoursConfig}
      columns={["Week from", "Approved", "Waiting", "Total"]}
      rows={rows.map((row) => [formatDate(row.from), number(row.approved), number(row.waiting), number(total(row))])}
      isEmpty={rows.every((row) => total(row) === 0)}
      emptyTitle="No hours recorded yet"
    >
      <BarChart accessibilityLayer data={rows} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="week" minTickGap={4} {...AXIS} />
        <YAxis allowDecimals={false} width={36} {...AXIS} />
        <ChartTooltip
          cursor={CURSOR}
          content={
            <ChartTip<(typeof rows)[number]>
              read={(row) => ({
                title: `Week from ${formatDate(row.from)}`,
                lines: [
                  ["Approved", number(row.approved)],
                  ["Waiting", number(row.waiting)],
                  ["Total", number(total(row))],
                ],
              })}
            />
          }
        />
        <BarStack radius={[4, 4, 0, 0]}>
          {(["approved", "waiting"] as const).map((key) => (
            // The card-coloured edge leaves a thin gap where the two parts meet.
            <Bar
              key={key}
              dataKey={key}
              stackId="hours"
              maxBarSize={24}
              fill={`var(--color-${key})`}
              stroke="var(--card)"
              strokeWidth={1}
              {...MOTION}
            />
          ))}
        </BarStack>
      </BarChart>
    </ChartCard>
  );
}

interface NamedAmount {
  name: string;
  value: number;
}
const MOST_BARS = 7;

/** Keeps the largest few and adds the rest together, so nothing is left out of the total. */
function topRows(rows: NamedAmount[]): NamedAmount[] {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  if (sorted.length <= MOST_BARS + 1) return sorted;
  const rest = sorted.slice(MOST_BARS).reduce((sum, row) => sum + row.value, 0);
  return [...sorted.slice(0, MOST_BARS), { name: "All others", value: rest }];
}

interface RankedChartProps {
  /** What each bar is. */
  rowName?: string;
  emptyTitle?: string;
  title: string;
  description: string;
  headline: string;
  note: string;
  column: string;
  rows: NamedAmount[];
  show: (value: number) => string;
}

/** Bars side by side, each with its own figure at the end, so no scale is needed. */
export function RankedChart({
  title,
  description,
  headline,
  note,
  column,
  rows,
  show,
  rowName = "Department",
  emptyTitle,
}: Readonly<RankedChartProps>) {
  const shown = topRows(rows);
  // Leaves room for the longest label, so an amount is never cut off.
  const labelRoom = 20 + 7 * Math.max(0, ...shown.map((row) => show(row.value).length));
  return (
    <ChartCard
      title={title}
      description={description}
      headline={headline}
      note={note}
      config={{ value: { label: column, theme: CHART_BLUE } }}
      columns={[rowName, column]}
      rows={[...rows].sort((a, b) => b.value - a.value).map((row) => [row.name, show(row.value)])}
      isEmpty={rows.every((row) => row.value === 0)}
      emptyTitle={emptyTitle}
    >
      <BarChart
        accessibilityLayer
        data={shown}
        layout="vertical"
        margin={{ left: 0, right: labelRoom, top: 0, bottom: 0 }}
      >
        <XAxis type="number" hide domain={[0, "dataMax"]} />
        <YAxis type="category" dataKey="name" width={104} {...AXIS} />
        <ChartTooltip
          cursor={CURSOR}
          content={<ChartTip<NamedAmount> read={(row) => ({ title: row.name, lines: [[column, show(row.value)]] })} />}
        />
        <Bar dataKey="value" fill="var(--color-value)" maxBarSize={20} radius={[0, 4, 4, 0]} {...MOTION}>
          <LabelList
            dataKey="value"
            position="right"
            offset={8}
            className="fill-foreground font-medium"
            formatter={(value) => show(Number(value))}
          />
        </Bar>
      </BarChart>
    </ChartCard>
  );
}

export function DepartmentChart() {
  const { data } = useHr();
  const rows = departmentSummary(data);
  return (
    <RankedChart
      title="People by department"
      description="Everyone employed today"
      headline={plural(rows.length, "department")}
      note={plural(
        rows.reduce((sum, row) => sum + row.people, 0),
        "person",
        "people",
      )}
      column="People"
      rows={rows.map((row) => ({ name: row.department, value: row.people }))}
      show={number}
    />
  );
}

export function SalaryChart() {
  const { data, can } = useHr();
  if (!can.viewPay) return null;
  const rows = departmentSummary(data);
  return (
    <RankedChart
      title="Salaries by department"
      description="Yearly pay for salaried staff. Hourly staff and employer costs are not included."
      headline={formatMoneyWhole(rows.reduce((sum, row) => sum + row.annualSalaries, 0))}
      note="a year"
      column="Yearly salaries"
      rows={rows.map((row) => ({ name: row.department, value: row.annualSalaries }))}
      show={formatMoneyWhole}
    />
  );
}

const leaveConfig = { days: { label: "Days", theme: CHART_BLUE } } satisfies ChartConfig;

export function LeaveChart() {
  const { data } = useHr();
  const [months, setMonths] = useState(6);
  const rows = monthlyLeave(data, months);
  const total = rows.reduce((sum, row) => sum + row.days, 0);
  return (
    <ChartCard
      title="Leave taken"
      description="Approved working days off in each month, all kinds of leave"
      headline={plural(total, "day")}
      note={`since ${rows[0].month}`}
      config={leaveConfig}
      columns={["Month", "Days"]}
      rows={rows.map((row) => [row.month, number(row.days)])}
      isEmpty={total === 0}
      emptyTitle="No approved leave in this period"
      controls={<PeriodPicker label="Period" value={months} options={MONTHS} onChange={setMonths} />}
    >
      <BarChart accessibilityLayer data={rows} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickFormatter={shortMonth} minTickGap={4} {...AXIS} />
        <YAxis width={32} {...AXIS} />
        <ChartTooltip
          cursor={CURSOR}
          content={
            <ChartTip<(typeof rows)[number]>
              read={(row) => ({ title: row.month, lines: [["Days off", number(row.days)]] })}
            />
          }
        />
        <Bar dataKey="days" fill="var(--color-days)" {...COLUMN} />
      </BarChart>
    </ChartCard>
  );
}

const invoicedConfig = { amount: { label: "Invoiced", theme: CHART_BLUE } } satisfies ChartConfig;

export function InvoicedChart() {
  const { data, can } = useHr();
  const [months, setMonths] = useState(6);
  if (!can.finance) return null;
  const rows = monthlyInvoiced(data, months);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return (
    <ChartCard
      title="Invoiced"
      description="By invoice date, before VAT. Drafts and cancelled invoices are not included."
      headline={formatMoney(total)}
      note={`since ${rows[0].month}`}
      config={invoicedConfig}
      columns={["Month", "Invoices", "Before VAT"]}
      rows={rows.map((row) => [row.month, row.invoices, formatMoney(row.amount)])}
      isEmpty={total === 0}
      emptyTitle="No invoices sent in this period"
      controls={<PeriodPicker label="Period" value={months} options={MONTHS} onChange={setMonths} />}
    >
      <BarChart accessibilityLayer data={rows} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickFormatter={shortMonth} minTickGap={4} {...AXIS} />
        <YAxis width={56} tickFormatter={shortMoney} {...AXIS} />
        <ChartTooltip
          cursor={CURSOR}
          content={
            <ChartTip<(typeof rows)[number]>
              read={(row) => ({
                title: row.month,
                lines: [
                  ["Before VAT", formatMoney(row.amount)],
                  ["Invoices", number(row.invoices)],
                ],
              })}
            />
          }
        />
        <Bar dataKey="amount" fill="var(--color-amount)" {...COLUMN} />
      </BarChart>
    </ChartCard>
  );
}

/** The home page shows two. Reports shows them all. */
export function HrCharts({ all = false }: Readonly<{ all?: boolean }>) {
  return (
    <section aria-label="Charts" className="grid gap-4 xl:grid-cols-2">
      <HeadcountChart />
      <HoursChart />
      {all && (
        <>
          <DepartmentChart />
          <SalaryChart />
          <LeaveChart />
          <InvoicedChart />
        </>
      )}
    </section>
  );
}
