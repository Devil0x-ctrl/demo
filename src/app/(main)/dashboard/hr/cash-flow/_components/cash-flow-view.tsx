"use client";

import { useState } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate, formatMoney, formatMoneyWhole, todayKey } from "@/lib/hr/format";
import { currentPayRate } from "@/lib/hr/metrics";
import { cashForecast } from "@/lib/hr/planning";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid } from "../../_components/page-kit";
import { usePeople } from "../../_components/use-people";

const toNumber = (value: string) => (Number.isFinite(Number(value)) ? Number(value) : 0);

export function CashFlowView() {
  const { data, can } = useHr();
  const { current } = usePeople();
  const salaries = current.reduce(
    (sum, person) => sum + Number(currentPayRate(data, person.id)?.annual_salary ?? 0),
    0,
  );
  const [balance, setBalance] = useState("");
  const [wages, setWages] = useState(String(Math.round(salaries / 12)));
  const [payDay, setPayDay] = useState("28");
  if (!can.finance) {
    return (
      <EmptyState title="Cash flow is private" description="Only owners, administrators and payroll can open it." />
    );
  }

  const day = Math.min(31, Math.max(1, Math.round(toNumber(payDay)) || 28));
  const weeks = cashForecast(data, toNumber(balance), Math.max(0, toNumber(wages)), day, todayKey()).map((week) => ({
    ...week,
    id: week.starts,
  }));
  const lowest = [...weeks].sort((a, b) => a.balance - b.balance)[0];
  const total = (key: "moneyIn" | "moneyOut") => weeks.reduce((sum, week) => sum + week[key], 0);

  return (
    <>
      <PageHeader
        section="Spending"
        title="Cash flow"
        description="Money expected in and out over the next 13 weeks, from your invoices, bills and pay."
      />
      <Card>
        <CardHeader>
          <CardTitle>Your figures</CardTitle>
          <CardDescription>These are only used on this page and are not saved.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="balance">In the bank today (£)</FieldLabel>
              <Input
                id="balance"
                type="number"
                placeholder="0"
                value={balance}
                onChange={(event) => setBalance(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="wages">Wages each month (£)</FieldLabel>
              <Input
                id="wages"
                type="number"
                min={0}
                value={wages}
                onChange={(event) => setWages(event.target.value)}
              />
              <FieldDescription>Starts with your salaries. Add hourly staff, tax and pension.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="pay-day">Pay day (day of the month)</FieldLabel>
              <Input
                id="pay-day"
                type="number"
                min={1}
                max={31}
                value={payDay}
                onChange={(event) => setPayDay(event.target.value)}
              />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
      <StatGrid
        stats={[
          { label: "Expected in", value: formatMoneyWhole(total("moneyIn")), note: "Unpaid invoices" },
          { label: "Expected out", value: formatMoneyWhole(total("moneyOut")), note: "Bills and wages" },
          {
            label: "Lowest point",
            value: formatMoneyWhole(lowest.balance),
            note: `Week of ${formatDate(lowest.starts)}`,
          },
          { label: "After 13 weeks", value: formatMoneyWhole(weeks[12].balance) },
        ]}
      />
      {lowest.balance < 0 && (
        <p role="status" className="text-destructive font-medium">
          You could run short in the week of {formatDate(lowest.starts)}. Chase late invoices or move a payment.
        </p>
      )}
      <RecordTable
        title="Week by week"
        description="Late invoices and bills are counted in the first week. Rent, tax and new sales are not included."
        rows={weeks}
        emptyTitle="Nothing to show"
        emptyDescription="Add invoices or bills first."
        columns={[
          { header: "Week of", cell: (row) => formatDate(row.starts) },
          { header: "In", align: "right", cell: (row) => formatMoney(row.moneyIn) },
          { header: "Out", align: "right", cell: (row) => formatMoney(row.moneyOut) },
          {
            header: "Balance",
            align: "right",
            cell: (row) => (
              <span className={row.balance < 0 ? "text-destructive" : undefined}>{formatMoney(row.balance)}</span>
            ),
          },
        ]}
      />
    </>
  );
}
