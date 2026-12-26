"use client";

import { Gift } from "lucide-react";

import { formatMoney } from "@/lib/hr/format";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { ConfirmButton, type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";

const CATEGORIES = ["Pension", "Health", "Wellbeing", "Insurance", "Time off", "Discounts", "Travel", "Other"];
const FIELDS: FieldDefinition[] = [
  { name: "name", label: "Benefit", required: true },
  {
    name: "category",
    label: "Category",
    type: "select",
    required: true,
    options: CATEGORIES.map((name) => ({ value: name, label: name })),
  },
  { name: "provider", label: "Provider" },
  { name: "monthly_cost", label: "Monthly cost (£)", type: "number", min: 0, step: 0.01 },
  { name: "eligibility", label: "Who can have it?", wide: true },
];
const toBenefit = (values: FormValues) => ({
  name: values.name,
  category: values.category,
  provider: values.provider || null,
  eligibility: values.eligibility || null,
  monthly_cost: values.monthly_cost ? Number(values.monthly_cost) : null,
});

export function BenefitsView() {
  const { data, can, insert, update, remove } = useHr();
  const active = data.benefits.filter((benefit) => benefit.is_active);

  return (
    <>
      <PageHeader
        section="People / Total rewards"
        title="Benefits & rewards"
        description="List what you offer, who can have it and what it costs."
      >
        {can.manageHr && (
          <RecordDialog
            label={
              <>
                <Gift data-icon="inline-start" />
                Add benefit
              </>
            }
            title="Add benefit"
            fields={FIELDS}
            onSubmit={async (values) =>
              Boolean(await insert("benefits", [{ ...toBenefit(values), is_active: true }], "Benefit added"))
            }
          />
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Benefits offered", value: active.length },
          ...(can.manageHr
            ? [
                {
                  label: "Recorded monthly cost",
                  value: formatMoney(active.reduce((sum, row) => sum + Number(row.monthly_cost ?? 0), 0)),
                },
              ]
            : []),
        ]}
      />
      <RecordTable
        title="Benefits"
        rows={can.manageHr ? data.benefits : active}
        emptyTitle="No benefits listed"
        emptyDescription="Benefits you add are visible to everyone in the company."
        columns={[
          { header: "Benefit", cell: (row) => <TwoLine primary={row.name} secondary={row.category} /> },
          { header: "Provider", cell: (row) => row.provider ?? "—" },
          { header: "Who can have it", cell: (row) => row.eligibility ?? "—" },
          ...(can.manageHr
            ? [
                {
                  header: "Monthly cost",
                  align: "right" as const,
                  cell: (row: (typeof data.benefits)[number]) =>
                    row.monthly_cost === null ? "—" : formatMoney(Number(row.monthly_cost)),
                },
              ]
            : []),
          {
            header: "Status",
            cell: (row) => (
              <StatusBadge status={row.is_active ? "active" : "paused"} label={row.is_active ? "Offered" : "Paused"} />
            ),
          },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              can.manageHr && (
                <RowActions>
                  <RecordDialog
                    label="Edit"
                    title="Edit benefit"
                    fields={FIELDS}
                    initial={{
                      name: row.name,
                      category: row.category,
                      provider: row.provider,
                      eligibility: row.eligibility,
                      monthly_cost: row.monthly_cost,
                    }}
                    buttonProps={{ size: "sm", variant: "ghost" }}
                    onSubmit={async (values) =>
                      Boolean(await update("benefits", row.id, toBenefit(values), "Benefit updated"))
                    }
                  />
                  <ConfirmButton
                    label={row.is_active ? "Pause" : "Offer again"}
                    title={row.is_active ? "Pause this benefit?" : "Offer this benefit again?"}
                    description={row.is_active ? "Employees will no longer see it." : "Employees will see it again."}
                    confirmLabel={row.is_active ? "Pause" : "Offer"}
                    onConfirm={() => update("benefits", row.id, { is_active: !row.is_active }, "Benefit updated")}
                  />
                  <ConfirmButton
                    label="Delete"
                    title={`Delete ${row.name}?`}
                    description="This cannot be undone."
                    confirmLabel="Delete"
                    onConfirm={() => remove("benefits", row.id, "Benefit deleted")}
                  />
                </RowActions>
              ),
          },
        ]}
      />
    </>
  );
}
