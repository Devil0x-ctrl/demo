"use client";

import { useState } from "react";

import { Download, LockKeyhole, TriangleAlert, Wallet } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney, titleCase, todayKey } from "@/lib/hr/format";
import { calculateGrossPay, currentPayRate, findPayRunGaps, isCurrentEmployee } from "@/lib/hr/metrics";
import type { PayFrequency, PayRun } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, StatGrid, StatusBadge } from "../../_components/page-kit";
import { ConfirmButton, type FormValues, RecordDialog } from "../../_components/record-dialog";
import { useDownload } from "../../_components/use-download";
import { usePeople } from "../../_components/use-people";

const listNames = (names: string[]) =>
  names.length > 5 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.join(", ");

const FREQUENCIES: PayFrequency[] = ["monthly", "four_weekly", "fortnightly", "weekly"];

export function PayrollView() {
  const { data, can, insert, update, remove } = useHr();
  const { canDownload, download } = useDownload();
  const { nameOf, find } = usePeople();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const today = todayKey();

  if (!can.payroll) {
    return (
      <EmptyState title="Payroll is private" description="Only owners, administrators and payroll can open this." />
    );
  }

  const runs = [...data.pay_runs].sort((a, b) => b.period_start.localeCompare(a.period_start));
  const selected = runs.find((run) => run.id === selectedId) ?? runs[0];
  const items = data.pay_run_items.filter((item) => item.pay_run_id === selected?.id);
  const describeGaps = (run: PayRun) => {
    const gaps = findPayRunGaps(data, run);
    return [
      gaps.noRate.length > 0 && `Left out, no pay rate: ${listNames(gaps.noRate)}.`,
      gaps.waiting > 0 &&
        `${gaps.waiting} ${gaps.waiting === 1 ? "timesheet is" : "timesheets are"} not approved, so those hours are not paid.`,
      gaps.changed.length > 0 && `Hours or pay changed since this was made: ${listNames(gaps.changed)}.`,
      gaps.toCheck.length > 0 && `Leave to check by hand: ${listNames(gaps.toCheck)}.`,
    ].filter((line) => line !== false);
  };
  const gaps = selected?.status === "draft" ? describeGaps(selected) : [];
  const itemsTotal = (run: PayRun) =>
    data.pay_run_items
      .filter((item) => item.pay_run_id === run.id)
      .reduce((sum, item) => sum + Number(item.gross_pay), 0);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEnd = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);

  const createRun = async (values: FormValues) => {
    const people = data.employees.filter(
      (person) =>
        person.start_date <= values.period_end &&
        (isCurrentEmployee(person, values.period_end) ||
          Boolean(person.end_date && person.end_date >= values.period_start)) &&
        currentPayRate(data, person.id, values.period_end)?.pay_frequency === values.pay_frequency,
    );
    const created = await insert("pay_runs", [
      {
        period_start: values.period_start,
        period_end: values.period_end,
        pay_date: values.pay_date,
        status: "draft",
        notes: titleCase(values.pay_frequency),
      },
    ]);
    if (!created) return false;
    const run = created[0];
    const saved = await insert(
      "pay_run_items",
      people.map((person) => {
        const { gross, note } = calculateGrossPay(data, person, values.period_start, values.period_end);
        return { pay_run_id: run.id, employee_id: person.id, gross_pay: gross, notes: note };
      }),
      "Pay run created",
    );
    if (!saved) {
      // Do not leave an empty run behind.
      await remove("pay_runs", run.id);
      return false;
    }
    setSelectedId(run.id);
    return true;
  };

  const exportRun = async (run: PayRun) => {
    const saved = await download(`pay-run-${run.period_start}-to-${run.period_end}.csv`, [
      ["Employee number", "Employee", "Period start", "Period end", "Gross pay", "Basis"],
      ...data.pay_run_items
        .filter((item) => item.pay_run_id === run.id)
        .map((item) => [
          find(item.employee_id)?.employee_number ?? "",
          nameOf(item.employee_id),
          run.period_start,
          run.period_end,
          Number(item.gross_pay),
          item.notes,
        ]),
    ]);
    if (saved && run.status === "approved") await update("pay_runs", run.id, { status: "exported" });
  };

  return (
    <>
      <PageHeader
        section="Pay & benefits / Payroll"
        title="Payroll"
        description="Turn pay rates and approved hours into a pay run, approve it, then export it for your payroll software."
      >
        <RecordDialog
          label={
            <>
              <Wallet data-icon="inline-start" />
              New pay run
            </>
          }
          title="New pay run"
          description="Includes everyone paid at this frequency. Approve timesheets first, because only approved hours count."
          fields={[
            {
              name: "pay_frequency",
              label: "Pay frequency",
              type: "select",
              required: true,
              options: FREQUENCIES.map((value) => ({ value, label: titleCase(value) })),
            },
            { name: "pay_date", label: "Pay date", type: "date", required: true },
            { name: "period_start", label: "Period start", type: "date", required: true },
            { name: "period_end", label: "Period end", type: "date", required: true },
          ]}
          initial={{ pay_frequency: "monthly", period_start: monthStart, period_end: monthEnd, pay_date: monthEnd }}
          validate={(values) => {
            if (values.period_end < values.period_start) return "The period ends before it starts.";
            const exists = data.pay_runs.some(
              (run) => run.period_start === values.period_start && run.period_end === values.period_end,
            );
            if (exists) return "A pay run already exists for those dates.";
            const anyone = data.employees.some(
              (person) => currentPayRate(data, person.id, values.period_end)?.pay_frequency === values.pay_frequency,
            );
            return anyone ? null : "Nobody has a pay rate at that frequency.";
          }}
          submitLabel="Create pay run"
          onSubmit={createRun}
        />
      </PageHeader>

      <Alert>
        <LockKeyhole />
        <AlertTitle>Gross pay only</AlertTitle>
        <AlertDescription>
          Tax, National Insurance, pension and HMRC submissions are not calculated here. Use payroll software recognised
          by HMRC for those.
        </AlertDescription>
      </Alert>

      <StatGrid
        stats={[
          { label: "Pay runs", value: runs.length },
          { label: "Latest gross total", value: runs[0] ? formatMoney(itemsTotal(runs[0])) : "—" },
          {
            label: "Hours awaiting approval",
            value: data.timesheets.filter((row) => row.status === "submitted").length,
            note: "Timesheets not yet counted",
          },
        ]}
      />

      <RecordTable
        title="Pay runs"
        rows={runs}
        emptyTitle="No pay runs yet"
        emptyDescription="Create one to calculate gross pay for a period."
        columns={[
          { header: "Period", cell: (row) => `${formatDate(row.period_start)} – ${formatDate(row.period_end)}` },
          { header: "Frequency", cell: (row) => row.notes ?? "—" },
          { header: "Pay date", cell: (row) => formatDate(row.pay_date) },
          { header: "Gross", align: "right", cell: (row) => formatMoney(itemsTotal(row)) },
          { header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <Button size="sm" variant="ghost" onClick={() => setSelectedId(row.id)}>
                  View
                </Button>
                {row.status === "draft" && (
                  <>
                    <ConfirmButton
                      label="Approve"
                      title="Approve this pay run?"
                      description={[
                        ...describeGaps(row),
                        `Gross total ${formatMoney(itemsTotal(row))}. The amounts are locked once approved.`,
                      ].join(" ")}
                      confirmLabel="Approve pay run"
                      buttonProps={{ variant: "default" }}
                      onConfirm={() => update("pay_runs", row.id, { status: "approved" }, "Pay run approved")}
                    />
                    <ConfirmButton
                      label="Delete"
                      title="Delete this draft?"
                      description="The draft and its calculated amounts are removed. Pay rates and timesheets are kept."
                      confirmLabel="Delete draft"
                      onConfirm={() => remove("pay_runs", row.id, "Draft deleted")}
                    />
                  </>
                )}
                {canDownload && ["approved", "exported"].includes(row.status) && (
                  <Button size="sm" variant="outline" onClick={() => void exportRun(row)}>
                    <Download data-icon="inline-start" />
                    Export
                  </Button>
                )}
              </RowActions>
            ),
          },
        ]}
      />

      {gaps.length > 0 && (
        <Alert>
          <TriangleAlert />
          <AlertTitle>Check this pay run before you approve it</AlertTitle>
          <AlertDescription>
            <ul className="flex list-disc flex-col gap-1 pl-4">
              {gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
            <p className="pt-2">To include changes, delete this draft and make the pay run again.</p>
          </AlertDescription>
        </Alert>
      )}

      {selected && (
        <RecordTable
          title={`${formatDate(selected.period_start)} – ${formatDate(selected.period_end)}`}
          description={
            selected.status === "draft"
              ? "Adjust an amount if needed before approving."
              : "Approved amounts cannot be changed."
          }
          rows={items}
          emptyTitle="No employees in this run"
          emptyDescription="Set pay rates, then create a new run."
          searchText={(row) => nameOf(row.employee_id)}
          columns={[
            { header: "Employee", cell: (row) => nameOf(row.employee_id) },
            { header: "Basis", cell: (row) => row.notes ?? "—" },
            { header: "Gross pay", align: "right", cell: (row) => formatMoney(Number(row.gross_pay)) },
            {
              header: "Actions",
              align: "right",
              cell: (row) =>
                selected.status === "draft" && (
                  <RecordDialog
                    label="Adjust"
                    title={`Adjust pay for ${nameOf(row.employee_id)}`}
                    fields={[
                      { name: "gross_pay", label: "Gross pay (£)", type: "number", min: 0, step: 0.01, required: true },
                      { name: "notes", label: "Reason", required: true },
                    ]}
                    initial={{ gross_pay: row.gross_pay }}
                    buttonProps={{ size: "sm", variant: "ghost" }}
                    onSubmit={async (values) =>
                      Boolean(
                        await update(
                          "pay_run_items",
                          row.id,
                          { gross_pay: Number(values.gross_pay), notes: values.notes },
                          "Pay adjusted",
                        ),
                      )
                    }
                  />
                ),
            },
          ]}
        />
      )}
    </>
  );
}
