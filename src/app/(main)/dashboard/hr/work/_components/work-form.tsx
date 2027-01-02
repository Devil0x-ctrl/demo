"use client";

import type { ComponentProps, ReactNode } from "react";

import type { NewRow, WorkRecord, WorkValues } from "@/lib/hr/types";
import {
  findModule,
  isClosed,
  kindField,
  moduleAccess,
  recordsIn,
  statusesFor,
  tableOf,
  type WorkField,
  type WorkModule,
} from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const isNumeric = (field: WorkField) => field.type === "money" || field.type === "number";

function toFormField(field: WorkField, records: WorkRecord[], industry: string | null): FieldDefinition {
  const { name, label, help, placeholder, when, options, from } = field;
  const isForThem = field.requiredFor !== undefined && field.requiredFor === industry;
  const required = isForThem ? true : field.required;
  const base = { name, label, required, help, placeholder, showWhen: when };
  if (field.type === "record") {
    const source = from ? findModule(from) : undefined;
    const rows = records.filter((row) => row.module === from);
    // Finished ones go last, because they are rarely the right choice.
    const isDone = (row: WorkRecord) => Boolean(source && isClosed(source, row));
    return {
      ...base,
      type: "select",
      options: rows
        .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || a.title.localeCompare(b.title))
        .map((row) => ({ value: row.id, label: row.title })),
    };
  }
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
  record?: WorkRecord;
  /** Fixes the property, project or client a new record belongs to. */
  parentId?: string;
  /** Answers already known, for a new record. */
  starting?: WorkValues & { title?: string };
  buttonProps?: ComponentProps<typeof RecordDialog>["buttonProps"];
  onSaved?: (record: WorkRecord) => void;
}

export function WorkFormButton({
  module,
  label,
  record,
  parentId,
  starting,
  buttonProps,
  onSaved,
}: Readonly<WorkFormProps>) {
  const { workspace, data, can, ownEmployeeId, insert, update } = useHr();
  const { options: people } = usePeople();
  const { manage } = moduleAccess(module, can);
  const parentModule = module.parent ? findModule(module.parent.module) : undefined;
  const parents = parentModule ? recordsIn(data, module).filter((row) => row.module === parentModule.id) : [];
  const fields: FieldDefinition[] = [
    { ...kindField(module), type: "select", wide: true },
    { name: "title", label: module.titleLabel, help: module.titleHelp, required: true, wide: true },
    // Someone adding their own record does not choose a person.
    ...(module.person && manage
      ? [
          {
            name: "employee_id",
            label: module.person.label,
            type: "select" as const,
            required: module.person.required,
            // Someone who has left stays on their old records.
            options:
              record?.employee_id && !people.some((person) => person.value === record.employee_id)
                ? [...people, { value: record.employee_id, label: "Former employee" }]
                : people,
          },
        ]
      : []),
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
    ...module.fields
      .filter((field) => manage || !field.staffOnly)
      .map((field) => toFormField(field, recordsIn(data, module), workspace.organisation.industry)),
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
          ? {
              ...record.data,
              title: record.title,
              parent_id: record.parent_id,
              customer_id: record.customer_id,
              employee_id: record.employee_id,
            }
          : starting
      }
      note={(values) => module.note?.(values) ?? null}
      buttonProps={buttonProps}
      validate={(values) => {
        if (values.title.length > 200) return "Keep the name under 200 characters.";
        const tooLong = module.fields.find((field) => (values[field.name]?.length ?? 0) > 4000);
        return tooLong ? `${tooLong.label} is too long.` : null;
      }}
      onSubmit={async (values) => {
        const table = tableOf(module);
        // Answers this person was not asked for are kept as they are.
        const kept = Object.fromEntries(
          module.fields
            .filter((field) => field.staffOnly && !manage)
            .map((field) => [field.name, record?.data[field.name] ?? null]),
        );
        // The reason someone started early is part of the record. The form does not ask for it, so it is carried over.
        const notes = Object.fromEntries(
          Object.entries(record?.data ?? {}).filter(([name]) => name.startsWith("start_reason")),
        );
        const answers = { ...notes, ...toRecordData(module, values), ...kept };
        const statuses = statusesFor(module, answers);
        const details = {
          title: values.title,
          ...(table === "industry_records" && {
            customer_id: module.customerLabel ? values.customer_id || null : null,
          }),
          ...(table === "people_records" && {
            employee_id: manage ? values.employee_id || null : (record?.employee_id ?? ownEmployeeId),
          }),
          parent_id: parentId ?? (values.parent_id || null),
          data: answers,
          // Changing the kind can rule out the current stage.
          status: statuses.some((status) => status.value === record?.status)
            ? (record?.status ?? statuses[0].value)
            : statuses[0].value,
        };
        const saved = record
          ? await update(table, record.id, details, "Saved")
          : (
              await insert(table, [{ ...details, module: module.id } as NewRow<typeof table>], `Added ${module.one}`)
            )?.[0];
        if (saved) onSaved?.(saved);
        return Boolean(saved);
      }}
    />
  );
}
