"use client";

import { useState } from "react";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatMoneyWhole, todayKey } from "@/lib/hr/format";
import { currentPayRate, fullName } from "@/lib/hr/metrics";

import { useHr } from "../../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, TwoLine } from "../../../_components/page-kit";
import { useDownload } from "../../../_components/use-download";
import { usePeople } from "../../../_components/use-people";

const toPercent = (value: string) => Math.min(100, Math.max(0, Number(value) || 0));

export function CompensationView() {
  const { data, can } = useHr();
  const { canDownload, download } = useDownload();
  const { current } = usePeople();
  const [budget, setBudget] = useState("6000");
  const [standard, setStandard] = useState("3");
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  if (!can.viewPay) {
    return <EmptyState title="Pay planning is private" description="Only HR and payroll can plan pay reviews." />;
  }

  const rows = current.flatMap((person) => {
    const salary = currentPayRate(data, person.id)?.annual_salary;
    if (salary === null || salary === undefined) return [];
    const percent = toPercent(overrides[person.id] ?? standard);
    const now = Number(salary);
    return [{ ...person, now, percent, increase: (now * percent) / 100 }];
  });
  const increase = rows.reduce((sum, row) => sum + row.increase, 0);
  const remaining = Math.max(0, Number(budget) || 0) - increase;

  return (
    <>
      <PageHeader
        section="AI & insights / Compensation"
        title="Compensation planning"
        description="Model a pay review with your current salaries. Nothing here changes anyone's pay."
      >
        {canDownload && (
          <Button
            variant="outline"
            onClick={() =>
              void download(`pay-review-${todayKey()}.csv`, [
                ["Employee", "Department", "Current salary", "Increase %", "New salary"],
                ...rows.map((row) => [
                  fullName(row),
                  row.department,
                  row.now,
                  row.percent,
                  Math.round((row.now + row.increase) * 100) / 100,
                ]),
              ])
            }
          >
            <Download data-icon="inline-start" />
            Export scenario
          </Button>
        )}
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Scenario</CardTitle>
          <CardDescription>Set one increase for everyone, then adjust individuals below.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="review-budget">Annual budget (£)</FieldLabel>
              <Input
                id="review-budget"
                type="number"
                min={0}
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="review-percent">Standard increase (%)</FieldLabel>
              <Input
                id="review-percent"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={standard}
                onChange={(event) => setStandard(event.target.value)}
              />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
      <StatGrid
        stats={[
          { label: "Proposed increase", value: formatMoneyWhole(increase), note: "A year, before employer costs" },
          {
            label: remaining < 0 ? "Over budget" : "Budget left",
            value: formatMoneyWhole(Math.abs(remaining)),
          },
          {
            label: "Salaries after review",
            value: formatMoneyWhole(rows.reduce((sum, row) => sum + row.now, increase)),
          },
        ]}
      />
      <RecordTable
        title="Salaried employees"
        description="Hourly paid staff are not included."
        rows={rows}
        emptyTitle="No salaries recorded"
        emptyDescription="Add annual salaries on the Pay rates page to model a review."
        searchText={(row) => `${fullName(row)} ${row.department ?? ""}`}
        columns={[
          { header: "Employee", cell: (row) => <TwoLine primary={fullName(row)} secondary={row.department} /> },
          { header: "Now", align: "right", cell: (row) => formatMoneyWhole(row.now) },
          {
            header: "Increase (%)",
            cell: (row) => (
              <Input
                className="w-24"
                type="number"
                min={0}
                max={100}
                step={0.1}
                aria-label={`Increase for ${fullName(row)}`}
                value={overrides[row.id] ?? standard}
                onChange={(event) => setOverrides({ ...overrides, [row.id]: event.target.value })}
              />
            ),
          },
          { header: "After", align: "right", cell: (row) => formatMoneyWhole(row.now + row.increase) },
        ]}
      />
    </>
  );
}
