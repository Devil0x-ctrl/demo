"use client";

import Link from "next/link";

import { ExternalLink, FileBadge } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { daysBetween, formatDate, todayKey } from "@/lib/hr/format";
import { findIndustry, suggestedRecords } from "@/lib/hr/industries";
import type { CompanyRecord } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import {
  EmptyState,
  PageHeader,
  RecordTable,
  RowActions,
  StatGrid,
  StatusBadge,
  TwoLine,
} from "../../_components/page-kit";
import { ConfirmButton, type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";

const FIELDS: FieldDefinition[] = [
  { name: "name", label: "Name", required: true, wide: true },
  { name: "provider", label: "Provider" },
  { name: "reference", label: "Policy or membership number" },
  { name: "expires_on", label: "Renewal date", type: "date" },
  { name: "notes", label: "Notes", type: "textarea" },
];
const toRecord = (values: FormValues) => ({
  name: values.name,
  provider: values.provider || null,
  reference: values.reference || null,
  expires_on: values.expires_on || null,
  notes: values.notes || null,
});

export function CompanyRecordsView() {
  const { workspace, data, can, insert, update, remove } = useHr();
  if (!can.compliance) {
    return (
      <EmptyState title="This page is private" description="HR and the legal team manage licences and insurance." />
    );
  }

  const today = todayKey();
  const industry = findIndustry(workspace.organisation.industry);
  const recorded = new Set(data.company_records.map((record) => record.name.toLowerCase()));
  const missing = suggestedRecords(workspace.organisation.industry).filter(
    (record) => !recorded.has(record.name.toLowerCase()),
  );
  const daysLeft = (record: CompanyRecord) => (record.expires_on ? daysBetween(today, record.expires_on) : null);
  const describe = (record: CompanyRecord) => {
    const days = daysLeft(record);
    if (days === null) return { status: "review", label: "No date set" };
    if (days < 0) return { status: "expired", label: "Renewal date passed" };
    return days <= 60 ? { status: "review", label: `${days} days left` } : { status: "active", label: "In date" };
  };
  const add = async (values: FormValues) =>
    Boolean(await insert("company_records", [toRecord(values)], "Record added"));

  return (
    <>
      <PageHeader
        section="Compliance / Company"
        title="Licences & insurance"
        description="Keep renewals in one place, so nothing important runs out."
      >
        <RecordDialog label="Add record" title="Add licence or insurance" fields={FIELDS} onSubmit={add} />
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Recorded", value: data.company_records.length },
          {
            label: "Renewal date passed",
            value: data.company_records.filter((row) => (daysLeft(row) ?? 0) < 0).length,
          },
          {
            label: "Due within 60 days",
            value: data.company_records.filter((row) => {
              const days = daysLeft(row);
              return days !== null && days >= 0 && days <= 60;
            }).length,
          },
        ]}
      />
      {missing.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {industry ? `Suggested for ${industry.label.toLowerCase()}` : "Suggested for every employer"}
            </CardTitle>
            <CardDescription>
              {industry ? (
                "Check the official page to see whether each one applies to you."
              ) : (
                <Link className="underline" href="/dashboard/hr/organisation">
                  Choose your industry to see more suggestions.
                </Link>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ItemGroup>
              {missing.map((record) => (
                <Item key={record.name} variant="outline" size="sm">
                  <ItemContent>
                    <ItemTitle>{record.name}</ItemTitle>
                    <ItemDescription>
                      {record.why}{" "}
                      <a href={record.source} target="_blank" rel="noreferrer">
                        Official guidance
                        <ExternalLink className="ml-1 inline size-3" aria-hidden="true" />
                      </a>
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <RecordDialog
                      label="Add"
                      title={`Add ${record.name}`}
                      fields={FIELDS}
                      initial={{ name: record.name }}
                      buttonProps={{ size: "sm", variant: "outline" }}
                      onSubmit={add}
                    />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
      )}
      <RecordTable
        title="Your records"
        rows={[...data.company_records].sort((a, b) => (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999"))}
        emptyTitle="Nothing recorded yet"
        emptyDescription="Add your insurance first, then any licences or memberships."
        searchText={(row) => `${row.name} ${row.provider ?? ""} ${row.reference ?? ""}`}
        columns={[
          {
            header: "Name",
            cell: (row) => (
              <TwoLine
                primary={
                  <span className="flex items-center gap-2">
                    <FileBadge className="size-4" aria-hidden="true" />
                    {row.name}
                  </span>
                }
                secondary={[row.provider, row.reference].filter(Boolean).join(" · ")}
              />
            ),
          },
          { header: "Renews", cell: (row) => formatDate(row.expires_on) },
          { header: "Status", cell: (row) => <StatusBadge {...describe(row)} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <RecordDialog
                  label="Edit"
                  title={`Edit ${row.name}`}
                  fields={FIELDS}
                  initial={{ ...row }}
                  buttonProps={{ size: "sm", variant: "ghost" }}
                  onSubmit={async (values) =>
                    Boolean(await update("company_records", row.id, toRecord(values), "Record updated"))
                  }
                />
                <ConfirmButton
                  label="Delete"
                  title={`Delete ${row.name}?`}
                  description="This cannot be undone."
                  confirmLabel="Delete"
                  onConfirm={() => remove("company_records", row.id, "Record deleted")}
                />
              </RowActions>
            ),
          },
        ]}
      />
    </>
  );
}
