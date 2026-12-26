"use client";

import { useState } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { addDays, formatDate, formatMoney, formatMoneyWhole, todayKey } from "@/lib/hr/format";
import { currentPayRate, fullName } from "@/lib/hr/metrics";
import { raisedPay } from "@/lib/hr/planning";
import { text } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, TwoLine } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const toPercent = (value: string) => {
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 && parsed <= 50 ? parsed : 0;
};

export function PayReviewView() {
  const { data, can, insert } = useHr();
  const { current } = usePeople();
  const today = todayKey();
  const [everyone, setEveryone] = useState("3");
  const [budget, setBudget] = useState("");
  const [from, setFrom] = useState(addDays(today, 30));
  const [custom, setCustom] = useState<Record<string, string>>({});

  if (!can.payroll) {
    return (
      <EmptyState
        title="Pay reviews are private"
        description="Only owners, administrators and payroll can open them."
      />
    );
  }

  const rows = current.map((person) => {
    const rate = currentPayRate(data, person.id);
    const isHourly = rate?.hourly_rate !== null && rate?.hourly_rate !== undefined;
    const amount = Number(rate?.annual_salary ?? rate?.hourly_rate ?? 0);
    const percent = toPercent(custom[person.id] ?? everyone);
    const review = data.people_records
      .filter((row) => row.module === "reviews" && row.employee_id === person.id && row.data.rating)
      .sort((a, b) => text(b.data.meeting_on).localeCompare(text(a.data.meeting_on)))[0];
    return {
      id: person.id,
      person,
      rate,
      isHourly,
      amount,
      percent,
      next: rate ? raisedPay(amount, percent, isHourly) : 0,
      rating: review ? text(review.data.rating) : null,
      clash: data.pay_rates.some((row) => row.employee_id === person.id && row.effective_from >= from),
    };
  });
  const salaried = rows.filter((row) => row.rate && !row.isHourly);
  const extra = salaried.reduce((sum, row) => sum + row.next - row.amount, 0);
  const limit = Number(budget) > 0 ? Number(budget) : null;
  const changing = rows.filter((row) => row.rate && row.next > row.amount && !row.clash);
  const clashes = rows.filter((row) => row.clash).length;
  const money = (row: (typeof rows)[number], value: number) =>
    row.isHourly ? `${formatMoney(value)} an hour` : formatMoneyWhole(value);

  const apply = () =>
    insert(
      "pay_rates",
      changing.map((row) => ({
        employee_id: row.id,
        effective_from: from,
        effective_to: null,
        annual_salary: row.isHourly ? null : row.next,
        hourly_rate: row.isHourly ? row.next : null,
        pay_frequency: row.rate?.pay_frequency ?? "monthly",
      })),
      `New pay set for ${changing.length} ${changing.length === 1 ? "person" : "people"}`,
    );

  return (
    <>
      <PageHeader
        section="Pay"
        title="Pay review"
        description="Try pay rises safely. Nothing changes until you apply them."
      >
        <ConfirmButton
          label="Apply new pay"
          title={`Change pay for ${changing.length} ${changing.length === 1 ? "person" : "people"}?`}
          description={`New rates start on ${formatDate(from)}. Current pay stays in place until then.${limit !== null && extra > limit ? " This is over your budget." : ""}`}
          confirmLabel="Apply new pay"
          buttonProps={{
            variant: "default",
            size: "default",
            disabled: changing.length === 0 || !from || from < today,
          }}
          onConfirm={apply}
        />
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Your plan</CardTitle>
          <CardDescription>Set a rise for everyone, then change it for anyone in the list.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="rise">Rise for everyone (%)</FieldLabel>
              <Input
                id="rise"
                type="number"
                min={0}
                max={50}
                step={0.1}
                value={everyone}
                onChange={(event) => setEveryone(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="budget">Yearly budget (£)</FieldLabel>
              <Input
                id="budget"
                type="number"
                min={0}
                placeholder="Optional"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="from">Starts on</FieldLabel>
              <Input id="from" type="date" min={today} value={from} onChange={(event) => setFrom(event.target.value)} />
              {clashes > 0 && (
                <FieldDescription>{clashes} already have a later rate and will be skipped.</FieldDescription>
              )}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
      <StatGrid
        stats={[
          { label: "Extra cost a year", value: formatMoneyWhole(extra), note: "Salaried staff, before employer costs" },
          {
            label: "Budget left",
            value: limit === null ? "—" : formatMoneyWhole(limit - extra),
            note: limit !== null && extra > limit ? "Over budget" : "Set a budget above",
          },
          { label: "Getting a rise", value: changing.length },
          { label: "No pay rate", value: rows.filter((row) => !row.rate).length },
        ]}
      />
      <RecordTable
        title="Everyone"
        description="Give people in similar jobs similar reasons. Check the result does not favour one group."
        rows={rows}
        emptyTitle="No employees yet"
        emptyDescription="Add employees and their pay first."
        searchText={(row) => `${fullName(row.person)} ${row.person.job_title} ${row.person.department ?? ""}`}
        columns={[
          {
            header: "Employee",
            cell: (row) => <TwoLine primary={fullName(row.person)} secondary={row.person.job_title} />,
          },
          { header: "Last review", cell: (row) => (row.rating ? `${row.rating} out of 5` : "—") },
          { header: "Pay now", align: "right", cell: (row) => (row.rate ? money(row, row.amount) : "Not set") },
          {
            header: "Rise (%)",
            align: "right",
            cell: (row) => (
              <Input
                aria-label={`Rise for ${fullName(row.person)}`}
                className="ml-auto w-20 text-right"
                type="number"
                min={0}
                max={50}
                step={0.1}
                disabled={!row.rate}
                value={custom[row.id] ?? everyone}
                onChange={(event) => setCustom({ ...custom, [row.id]: event.target.value })}
              />
            ),
          },
          { header: "New pay", align: "right", cell: (row) => (row.rate ? money(row, row.next) : "—") },
        ]}
      />
    </>
  );
}
