"use client";

import { ShieldCheck } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { daysBetween, formatDate, todayKey } from "@/lib/hr/format";
import { latestRightToWork } from "@/lib/hr/metrics";
import type { RightToWorkCheck } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const NO_TIME_LIMIT = ["British / Irish", "Settled status"];
const PERMISSIONS = [
  ...NO_TIME_LIMIT,
  "Pre-settled status",
  "Skilled Worker",
  "Graduate",
  "Student",
  "Dependant",
  "Other",
];

function describeCheck(check: RightToWorkCheck | undefined, today: string) {
  if (!check?.checked_on) return { status: "expired", label: "No check recorded", days: null };
  if (!check.expires_on) {
    return NO_TIME_LIMIT.includes(check.permission)
      ? { status: "active", label: "No time limit", days: null }
      : { status: "review", label: "Expiry not recorded", days: null };
  }
  const days = daysBetween(today, check.expires_on);
  if (days < 0) return { status: "expired", label: "Date passed", days };
  if (days <= 60) return { status: "review", label: `${days} days left`, days };
  return { status: "active", label: "In date", days };
}

export function RightToWorkView() {
  const { data, can, insert } = useHr();
  const { current, options, nameOf } = usePeople();
  const today = todayKey();

  if (!can.manageHr) {
    return <EmptyState title="Right-to-work records are private" description="Only HR can see them." />;
  }

  const latest = new Map(latestRightToWork(data).map((check) => [check.employee_id, check]));
  const rows = current
    .map((person) => ({ ...person, check: latest.get(person.id), state: describeCheck(latest.get(person.id), today) }))
    .sort(
      (a, b) =>
        Number(b.state.status === "expired") - Number(a.state.status === "expired") ||
        (a.state.days ?? Number.POSITIVE_INFINITY) - (b.state.days ?? Number.POSITIVE_INFINITY),
    );

  return (
    <>
      <PageHeader
        section="People & compliance / UK right to work"
        title="Visa & right to work"
        description="See who has been checked, whose permission ends soon and who still needs a check."
      >
        <RecordDialog
          label={
            <>
              <ShieldCheck data-icon="inline-start" />
              Record check
            </>
          }
          title="Record a right-to-work check"
          description="Do not enter passport, visa or share code numbers here."
          fields={[
            { name: "employee_id", label: "Employee", type: "select", required: true, options },
            {
              name: "permission",
              label: "Permission",
              type: "select",
              required: true,
              options: PERMISSIONS.map((name) => ({ value: name, label: name })),
            },
            { name: "checked_on", label: "Date checked", type: "date", required: true, max: today },
            { name: "expires_on", label: "Permission ends", type: "date", help: "Leave empty if there is no limit." },
            { name: "notes", label: "Notes", type: "textarea" },
          ]}
          initial={{ checked_on: today }}
          validate={(values) =>
            values.expires_on || NO_TIME_LIMIT.includes(values.permission) || values.permission === "Other"
              ? null
              : "Add the date this permission ends."
          }
          submitLabel="Save check"
          onSubmit={async (values) =>
            Boolean(
              await insert(
                "right_to_work_checks",
                [
                  {
                    employee_id: values.employee_id,
                    permission: values.permission,
                    checked_on: values.checked_on,
                    expires_on: values.expires_on || null,
                    notes: values.notes || null,
                  },
                ],
                "Check recorded",
              ),
            )
          }
        />
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Employees", value: rows.length },
          { label: "Date passed", value: rows.filter((row) => row.state.days !== null && row.state.days < 0).length },
          {
            label: "Ends within 60 days",
            value: rows.filter((row) => row.state.days !== null && row.state.days >= 0 && row.state.days <= 60).length,
          },
          { label: "No check recorded", value: rows.filter((row) => !row.check?.checked_on).length },
        ]}
      />
      <Alert>
        <ShieldCheck />
        <AlertTitle>This is a register, not a check</AlertTitle>
        <AlertDescription>
          Complete each check by following{" "}
          <a href="https://www.gov.uk/check-job-applicant-right-to-work" target="_blank" rel="noreferrer">
            GOV.UK guidance
          </a>
          , then record it here.
        </AlertDescription>
      </Alert>
      <RecordTable
        title="Register"
        description="Shows the latest check for each current employee. Earlier checks are kept."
        rows={rows}
        emptyTitle="No employees yet"
        emptyDescription="Add employees, then record their checks."
        searchText={(row) => `${nameOf(row.id)} ${row.check?.permission ?? ""}`}
        columns={[
          { header: "Employee", cell: (row) => <TwoLine primary={nameOf(row.id)} secondary={row.job_title} /> },
          { header: "Permission", cell: (row) => row.check?.permission ?? "—" },
          { header: "Checked", cell: (row) => formatDate(row.check?.checked_on) },
          { header: "Ends", cell: (row) => formatDate(row.check?.expires_on) },
          { header: "Status", cell: (row) => <StatusBadge status={row.state.status} label={row.state.label} /> },
        ]}
      />
    </>
  );
}
