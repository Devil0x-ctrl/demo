"use client";

import type { ComponentProps, ReactNode } from "react";

import type { IndustryRecord, WorkValues } from "@/lib/hr/types";
import { findModule, kindField, statusesFor, type WorkField, type WorkModule } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const isNumeric = (field: WorkField) => field.type === "money" || field.type === "number";

function toFormField(field: WorkField): FieldDefinition {
  const { name, label, required, help, placeholder, when, options } = field;
  const base = { name, label, required, help, placeholder, showWhen: when };
  if (field.type === "yesno") return { ...base, type: "select", options: YES_NO };
  if (field.type === "select") return { ...base, type: "select", options };
  if (isNumeric(field)) {
    return {
      ...base,
      type: "number",
      min: field.min ?? 0,
      max: field.max ?? 1_000_000_000,
      step: field.type === "money" ? 0.01 : "any",
    };
  }
  return { ...base, type: field.type as "text" | "textarea" | "date" | "time" | undefined };
}

/** Keeps only the answers that were asked for, with numbers stored as numbers. */
function toRecordData(module: WorkModule, values: FormValues): WorkValues {
  const data: WorkValues = { kind: values.kind };
  for (const field of module.fields) {
    const answer = values[field.name];
    if (!answer) continue;
    data[field.name] = isNumeric(field) ? Number(answer) : answer;
  }
  return data;
}

interface WorkFormProps {
  module: WorkModule;
  label: ReactNode;
  record?: IndustryRecord;
  /** Fixes the property, project or client a new record belongs to. */
  parentId?: string;
  buttonProps?: ComponentProps<typeof RecordDialog>["buttonProps"];
  onSaved?: (record: IndustryRecord) => void;
}

export function WorkFormButton({ module, label, record, parentId, buttonProps, onSaved }: Readonly<WorkFormProps>) {
  const { data, insert, update } = useHr();
  const parentModule = module.parent ? findModule(module.parent.module) : undefined;
  const parents = parentModule ? data.industry_records.filter((row) => row.module === parentModule.id) : [];
  const fields: FieldDefinition[] = [
    { ...kindField(module), type: "select", wide: true },
    { name: "title", label: module.titleLabel, help: module.titleHelp, required: true, wide: true },
    ...(module.parent && !parentId
      ? [
          {
            name: "parent_id",
            label: module.parent.label,
            type: "select" as const,
            required: module.parent.required,
            options: parents.map((row) => ({ value: row.id, label: row.title })),
          },
        ]
      : []),
    ...(module.customerLabel
      ? [
          {
            name: "customer_id",
            label: module.customerLabel,
            type: "select" as const,
            options: data.customers.map((row) => ({ value: row.id, label: row.name })),
            help: "Add new people under Customers.",
          },
        ]
      : []),
    ...module.fields.map(toFormField),
  ];

  return (
    <RecordDialog
      label={label}
      title={record ? `Edit ${module.one}` : `New ${module.one}`}
      description="You only see questions that fit your answers."
      chooser={{ name: "kind", label: module.kindQuestion, options: module.kinds }}
      fields={fields}
      initial={
        record
          ? { ...record.data, title: record.title, parent_id: record.parent_id, customer_id: record.customer_id }
          : undefined
      }
      note={(values) => module.note?.(values) ?? null}
      buttonProps={buttonProps}
      validate={(values) => {
        if (values.title.length > 200) return "Keep the name under 200 characters.";
        const tooLong = module.fields.find((field) => (values[field.name]?.length ?? 0) > 4000);
        return tooLong ? `${tooLong.label} is too long.` : null;
      }}
      onSubmit={async (values) => {
        const answers = toRecordData(module, values);
        const statuses = statusesFor(module, answers);
        const details = {
          title: values.title,
          customer_id: module.customerLabel ? values.customer_id || null : null,
          parent_id: parentId ?? (values.parent_id || null),
          data: answers,
          // Changing the kind can rule out the current stage.
          status: statuses.some((status) => status.value === record?.status)
            ? (record?.status ?? statuses[0].value)
            : statuses[0].value,
        };
        const saved = record
          ? await update("industry_records", record.id, details, "Saved")
          : (await insert("industry_records", [{ ...details, module: module.id }], `Added ${module.one}`))?.[0];
        if (saved) onSaved?.(saved);
        return Boolean(saved);
      }}
    />
  );
}
