"use client";

import { Banknote } from "lucide-react";

import { formatDate, formatMoney, formatMoneyWhole, titleCase, todayKey } from "@/lib/hr/format";
import { currentPayRate } from "@/lib/hr/metrics";
import type { PayFrequency, PayRate } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, TwoLine } from "../../_components/page-kit";
import { RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const FREQUENCIES: PayFrequency[] = ["monthly", "four_weekly", "fortnightly", "weekly"];

const describeRate = (rate: PayRate) =>
  rate.annual_salary !== null
    ? `${formatMoneyWhole(Number(rate.annual_salary))} a year`
    : `${formatMoney(Number(rate.hourly_rate))} an hour`;

export function PayRatesView() {
  const { data, can, insert } = useHr();
  const { current, options, nameOf } = usePeople();
  const today = todayKey();

  if (!can.viewPay) {
    return <EmptyState title="Pay is private" description="Only HR and payroll can see pay rates." icon={Banknote} />;
  }
  const rates = current.map((person) => currentPayRate(data, person.id));

  return (
    <>
      <PageHeader
        section="Pay & benefits / Pay"
        title="Pay rates"
        description="Record salaries and hourly rates with a start date. Earlier rates are kept as history."
      >
        {can.payroll && (
          <RecordDialog
            label="Set pay rate"
            title="Set pay rate"
            description="Check hourly rates against the current National Minimum Wage on GOV.UK."
            fields={[
              { name: "employee_id", label: "Employee", type: "select", required: true, options },
              { name: "effective_from", label: "Applies from", type: "date", required: true },
              {
                name: "basis",
                label: "Pay basis",
                type: "select",
                required: true,
                options: [
                  { value: "annual_salary", label: "Annual salary" },
                  { value: "hourly_rate", label: "Hourly rate" },
                ],
              },
              { name: "amount", label: "Amount (£)", type: "number", min: 0.01, step: 0.01, required: true },
              {
                name: "pay_frequency",
                label: "Paid",
                type: "select",
                required: true,
                options: FREQUENCIES.map((value) => ({ value, label: titleCase(value) })),
              },
            ]}
            initial={{ effective_from: today, basis: "annual_salary", pay_frequency: "monthly" }}
            validate={(values) => {
              if (!(Number(values.amount) > 0)) return "Enter an amount above zero.";
              const clash = data.pay_rates.some(
                (rate) => rate.employee_id === values.employee_id && rate.effective_from === values.effective_from,
              );
              return clash ? "This person already has a rate starting that day." : null;
            }}
            onSubmit={async (values) =>
              Boolean(
                await insert(
                  "pay_rates",
                  [
                    {
                      employee_id: values.employee_id,
                      effective_from: values.effective_from,
                      effective_to: null,
                      annual_salary: values.basis === "annual_salary" ? Number(values.amount) : null,
                      hourly_rate: values.basis === "hourly_rate" ? Number(values.amount) : null,
                      pay_frequency: values.pay_frequency as PayFrequency,
                    },
                  ],
                  "Pay rate saved",
                ),
              )
            }
          />
        )}
      </PageHeader>
      <StatGrid
        stats={[
          {
            label: "Annual salaries",
            value: formatMoneyWhole(rates.reduce((sum, rate) => sum + Number(rate?.annual_salary ?? 0), 0)),
            note: "Salaried staff only, before employer costs",
          },
          { label: "Salaried", value: rates.filter((rate) => rate && rate.annual_salary !== null).length },
          { label: "Hourly paid", value: rates.filter((rate) => rate && rate.hourly_rate !== null).length },
          { label: "No rate recorded", value: rates.filter((rate) => !rate).length },
        ]}
      />
      <RecordTable
        title="Current pay"
        rows={current}
        emptyTitle="No employees yet"
        emptyDescription="Add employees, then set their pay."
        searchText={(row) => `${nameOf(row.id)} ${row.department ?? ""}`}
        columns={[
          { header: "Employee", cell: (row) => <TwoLine primary={nameOf(row.id)} secondary={row.job_title} /> },
          {
            header: "Current rate",
            cell: (row) => {
              const rate = currentPayRate(data, row.id);
              return rate ? describeRate(rate) : "Not set";
            },
          },
          { header: "Paid", cell: (row) => titleCase(currentPayRate(data, row.id)?.pay_frequency ?? "—") },
          { header: "Since", cell: (row) => formatDate(currentPayRate(data, row.id)?.effective_from) },
        ]}
      />
      <RecordTable
        title="History"
        description="Every rate recorded, including ones that start in the future."
        rows={[...data.pay_rates].sort((a, b) => b.effective_from.localeCompare(a.effective_from))}
        emptyTitle="No pay history"
        emptyDescription="Rates appear here once they are saved."
        searchText={(row) => nameOf(row.employee_id)}
        columns={[
          { header: "Employee", cell: (row) => nameOf(row.employee_id) },
          { header: "Rate", cell: describeRate },
          { header: "From", cell: (row) => formatDate(row.effective_from) },
        ]}
      />
    </>
  );
}
