"use client";

import { ReceiptText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import type { Expense, ExpenseStatus } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const CATEGORIES = ["Travel", "Mileage", "Accommodation", "Meals", "Equipment", "Training", "Recruitment", "Other"];

export function ExpensesView() {
  const { data, can, ownEmployeeId, insert, update } = useHr();
  const { requestOptions, nameOf } = usePeople();
  const today = todayKey();
  const total = (status: ExpenseStatus) =>
    formatMoney(data.expenses.filter((row) => row.status === status).reduce((sum, row) => sum + Number(row.amount), 0));
  const setStatus = (row: Expense, status: ExpenseStatus, message: string, note: string | null = row.review_note) =>
    update("expenses", row.id, { status, review_note: note }, message);

  return (
    <>
      <PageHeader
        section="Pay & benefits / Expenses"
        title="Expenses"
        description="Claim work costs, review them and mark them as paid."
      >
        {requestOptions.length > 0 && (
          <RecordDialog
            label={
              <>
                <ReceiptText data-icon="inline-start" />
                New claim
              </>
            }
            title="New expense claim"
            fields={[
              { name: "employee_id", label: "Employee", type: "select", required: true, options: requestOptions },
              { name: "spent_on", label: "Date spent", type: "date", required: true, max: today },
              {
                name: "category",
                label: "Category",
                type: "select",
                required: true,
                options: CATEGORIES.map((name) => ({ value: name, label: name })),
              },
              { name: "amount", label: "Amount (£)", type: "number", min: 0.01, step: 0.01, required: true },
              { name: "description", label: "What was it for?", type: "textarea", required: true },
            ]}
            initial={{ employee_id: ownEmployeeId ?? requestOptions[0].value, spent_on: today, category: "Travel" }}
            validate={(values) => (Number(values.amount) > 0 ? null : "Enter an amount above zero.")}
            submitLabel="Submit claim"
            onSubmit={async (values) =>
              Boolean(
                await insert(
                  "expenses",
                  [
                    {
                      employee_id: values.employee_id,
                      spent_on: values.spent_on,
                      category: values.category,
                      description: values.description,
                      amount: Number(values.amount),
                      status: "submitted",
                      review_note: null,
                    },
                  ],
                  "Claim submitted",
                ),
              )
            }
          />
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "To review", value: total("submitted") },
          { label: "Approved, not paid", value: total("approved") },
          { label: "Paid", value: total("paid") },
        ]}
      />
      <RecordTable
        title="Claims"
        rows={[...data.expenses].sort((a, b) => b.spent_on.localeCompare(a.spent_on))}
        emptyTitle="No expense claims"
        emptyDescription="New claims appear here for review."
        searchText={(row) => `${nameOf(row.employee_id)} ${row.category} ${row.description}`}
        columns={[
          { header: "Employee", cell: (row) => <TwoLine primary={nameOf(row.employee_id)} secondary={row.category} /> },
          { header: "Date", cell: (row) => formatDate(row.spent_on) },
          { header: "Details", cell: (row) => <TwoLine primary={row.description} secondary={row.review_note} /> },
          { header: "Amount", align: "right", cell: (row) => formatMoney(Number(row.amount)) },
          { header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              can.reviewExpenses && (
                <RowActions>
                  {row.status === "submitted" && (
                    <>
                      <Button size="sm" onClick={() => void setStatus(row, "approved", "Claim approved")}>
                        Approve
                      </Button>
                      <RecordDialog
                        label="Reject"
                        title="Reject this claim"
                        fields={[{ name: "note", label: "Reason", type: "textarea", required: true }]}
                        submitLabel="Reject claim"
                        buttonProps={{ size: "sm", variant: "outline" }}
                        onSubmit={async (values) =>
                          Boolean(await setStatus(row, "rejected", "Claim rejected", values.note))
                        }
                      />
                    </>
                  )}
                  {row.status === "approved" && can.payroll && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void setStatus(row, "paid", "Claim marked as paid")}
                    >
                      Mark as paid
                    </Button>
                  )}
                </RowActions>
              ),
          },
        ]}
      />
    </>
  );
}
