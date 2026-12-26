"use client";

import Link from "next/link";

import { cn } from "cn";
import { Building2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/hr/permissions";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions } from "../../_components/page-kit";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";

const LEAVE_FIELDS: FieldDefinition[] = [
  { name: "name", label: "Name", required: true },
  {
    name: "annual_allowance_days",
    label: "Days a year",
    type: "number",
    min: 0,
    step: 0.5,
    help: "Leave empty for no fixed allowance.",
  },
  {
    name: "is_paid",
    label: "Paid",
    type: "select",
    required: true,
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
];
const toLeaveType = (values: FormValues) => ({
  name: values.name,
  annual_allowance_days: values.annual_allowance_days ? Number(values.annual_allowance_days) : null,
  is_paid: values.is_paid === "yes",
});

export function SettingsView() {
  const { workspace, data, can, insert, update, updateOrganisation } = useHr();
  const { organisation } = workspace;
  const details = [
    ["Name", organisation.name],
    ["Legal name", organisation.legal_name],
    ["Company number", organisation.company_number],
    ["Your access", ROLE_LABELS[workspace.role]],
  ];

  return (
    <>
      <PageHeader
        section="Administration / Company"
        title="Company settings"
        description="Company details and the leave rules used across the workspace."
      >
        <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/organisation">
          <Building2 data-icon="inline-start" />
          Industry and size
        </Link>
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Company details</CardTitle>
          <CardDescription>Shown to everyone in the workspace.</CardDescription>
          {can.admin && (
            <CardAction>
              <RecordDialog
                label="Edit"
                title="Edit company details"
                fields={[
                  { name: "name", label: "Name", required: true, wide: true },
                  { name: "legal_name", label: "Legal name" },
                  { name: "company_number", label: "Company number" },
                ]}
                initial={{ ...organisation }}
                buttonProps={{ variant: "outline", size: "sm" }}
                validate={(values) => (values.name.length < 2 ? "Enter at least 2 characters." : null)}
                onSubmit={(values) =>
                  updateOrganisation(
                    {
                      name: values.name,
                      legal_name: values.legal_name || null,
                      company_number: values.company_number || null,
                    },
                    "Company details saved",
                  )
                }
              />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="text-muted-foreground text-sm">{label}</dt>
                <dd className="font-medium">{value ?? "Not set"}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <RecordTable
        title="Leave types"
        description="UK workers are normally entitled to 5.6 weeks of paid holiday a year, which is 28 days for a five-day week."
        rows={data.leave_types}
        emptyTitle="No leave types"
        emptyDescription="Add at least one so people can request leave."
        toolbar={
          can.manageHr && (
            <RecordDialog
              label="Add leave type"
              title="Add leave type"
              fields={LEAVE_FIELDS}
              initial={{ is_paid: "yes" }}
              buttonProps={{ variant: "outline" }}
              onSubmit={async (values) =>
                Boolean(await insert("leave_types", [toLeaveType(values)], "Leave type added"))
              }
            />
          )
        }
        columns={[
          { header: "Name", cell: (row) => row.name },
          { header: "Paid", cell: (row) => (row.is_paid ? "Yes" : "No") },
          { header: "Days a year", align: "right", cell: (row) => row.annual_allowance_days ?? "No limit set" },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              can.manageHr && (
                <RowActions>
                  <RecordDialog
                    label="Edit"
                    title="Edit leave type"
                    fields={LEAVE_FIELDS}
                    initial={{
                      name: row.name,
                      annual_allowance_days: row.annual_allowance_days,
                      is_paid: row.is_paid ? "yes" : "no",
                    }}
                    buttonProps={{ size: "sm", variant: "ghost" }}
                    onSubmit={async (values) =>
                      Boolean(await update("leave_types", row.id, toLeaveType(values), "Leave type updated"))
                    }
                  />
                </RowActions>
              ),
          },
        ]}
      />
    </>
  );
}
