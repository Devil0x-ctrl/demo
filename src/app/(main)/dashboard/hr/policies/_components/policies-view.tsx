"use client";

import { cn } from "cn";
import { ExternalLink, FilePlus2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, titleCase } from "@/lib/hr/format";
import type { Policy } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatusBadge } from "../../_components/page-kit";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";

const STATUSES: Policy["status"][] = ["draft", "published", "archived"];
const FIELDS: FieldDefinition[] = [
  { name: "title", label: "Title", required: true },
  { name: "category", label: "Category", required: true, placeholder: "e.g. Leave, conduct" },
  { name: "version", label: "Version", required: true },
  { name: "effective_from", label: "Effective from", type: "date" },
  {
    name: "status",
    label: "Status",
    type: "select",
    required: true,
    help: "Everyone in the company can read published policies.",
    wide: true,
    options: STATUSES.map((value) => ({ value, label: titleCase(value) })),
  },
  { name: "body", label: "Policy text", type: "textarea", required: true },
];
const toPolicy = (values: FormValues) => ({
  title: values.title,
  category: values.category,
  version: values.version,
  effective_from: values.effective_from || null,
  status: values.status as Policy["status"],
  body: values.body,
});

const GUIDANCE = [
  ["Employing people", "https://www.gov.uk/browse/employing-people"],
  ["Holiday entitlement", "https://www.gov.uk/holiday-entitlement-rights"],
  ["Right-to-work checks", "https://www.gov.uk/check-job-applicant-right-to-work"],
  ["Acas advice for employers", "https://www.acas.org.uk/"],
];

export function PoliciesView() {
  const { data, can, insert, update } = useHr();
  const visible = can.manageHr ? data.policies : data.policies.filter((policy) => policy.status === "published");

  return (
    <>
      <PageHeader
        section="People & compliance / Policies"
        title="UK HR policies"
        description="Write, version and publish company policies. Check legal rules against official guidance first."
      >
        {can.manageHr && (
          <RecordDialog
            label={
              <>
                <FilePlus2 data-icon="inline-start" />
                New policy
              </>
            }
            title="New policy"
            fields={FIELDS}
            initial={{ version: "1.0", status: "draft" }}
            onSubmit={async (values) => Boolean(await insert("policies", [toPolicy(values)], "Policy saved"))}
          />
        )}
      </PageHeader>
      {visible.length === 0 && (
        <EmptyState title="No policies yet" description="Published policies appear here for everyone." />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {visible.map((policy) => (
          <Card key={policy.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {policy.title}
                <StatusBadge status={policy.status} />
              </CardTitle>
              <CardDescription>
                {policy.category} · Version {policy.version} · From {formatDate(policy.effective_from)}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-start gap-4">
              <p className="whitespace-pre-wrap">{policy.body}</p>
              {can.manageHr && (
                <RecordDialog
                  label="Edit"
                  title="Edit policy"
                  fields={FIELDS}
                  initial={{ ...policy }}
                  buttonProps={{ size: "sm", variant: "outline" }}
                  onSubmit={async (values) =>
                    Boolean(await update("policies", policy.id, toPolicy(values), "Policy saved"))
                  }
                />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Official guidance</CardTitle>
          <CardDescription>These open in a new tab.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {GUIDANCE.map(([label, href]) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              {label}
              <ExternalLink data-icon="inline-end" />
            </a>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
