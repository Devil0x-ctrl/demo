"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Download, ShieldCheck, UserPlus } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { type ClearanceState, getClearance, RIGHT_TO_WORK_GUIDE, SUBCONTRACTOR_RULE_FROM } from "@/lib/hr/clearance";
import { formatDate, todayKey } from "@/lib/hr/format";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";

const STATES: Record<ClearanceState, { label: string; badge: string }> = {
  stop: { label: "Not cleared", badge: "expired" },
  review: { label: "Check the record", badge: "review" },
  ending: { label: "Ends soon", badge: "review" },
  cleared: { label: "Cleared", badge: "active" },
};
const LONG = { day: "numeric", month: "long", year: "numeric" } as const;

/** One answer for each person: can they start work today, and what proves it. */
export function ClearedView() {
  const { workspace, data, can } = useHr();
  const { canDownload, downloadExcel } = useDownload();
  const [filter, setFilter] = useState<ClearanceState | "all">("all");

  if (!can.manageHr) {
    return <EmptyState title="Right-to-work records are private" description="Only HR can see them." />;
  }

  const today = todayKey();
  const rows = getClearance(data, today);
  const count = (state: ClearanceState) => rows.filter((row) => row.state === state).length;

  const downloadProof = () =>
    void downloadExcel(`right-to-work-proof-${today}.xlsx`, [
      {
        name: "Proof",
        rows: [
          [
            "Name",
            "Type",
            "Role",
            "Started or starts",
            "Result",
            "Checked on",
            "How, or permission",
            "Permission ends",
            "To do",
          ],
          ...rows.map((row) => [
            row.name,
            row.type,
            row.role,
            row.starts,
            STATES[row.state].label,
            row.checkedOn,
            row.route,
            row.ends,
            row.reasons.join(". "),
          ]),
        ],
      },
      {
        name: "About this file",
        rows: [
          ["Company", "Made on", "What it is"],
          [
            workspace.organisation.legal_name ?? workspace.organisation.name,
            today,
            "A list of the checks recorded in the app. Keep the original evidence of each check as well.",
          ],
        ],
      },
    ]);

  return (
    <>
      <PageHeader
        section="Compliance / Cleared to work"
        title="Cleared to work"
        description="Who can start work, who cannot yet, and the proof for each person. Employees and subcontractors together."
      >
        {canDownload && rows.length > 0 && (
          <Button variant="outline" data-help="proof" onClick={downloadProof}>
            <Download data-icon="inline-start" />
            Download proof
          </Button>
        )}
        <Link className={cn(buttonVariants())} href="/dashboard/hr/work/contractors">
          <UserPlus data-icon="inline-start" />
          Add a subcontractor
        </Link>
      </PageHeader>

      <StatGrid
        stats={[
          { label: "Not cleared", value: count("stop"), note: "Should not start yet" },
          { label: "Check the record", value: count("review"), note: "Something is missing" },
          { label: "Ends soon", value: count("ending"), note: "Within 60 days" },
          { label: "Cleared", value: count("cleared"), note: `Of ${rows.length} people` },
        ]}
      />

      <RecordTable
        title="Everyone who works for you"
        rows={rows.filter((row) => filter === "all" || row.state === filter)}
        emptyTitle="Nobody here"
        emptyDescription="Add employees and subcontractors to see who is cleared."
        searchText={(row) => `${row.name} ${row.type} ${row.role}`}
        toolbar={
          <NativeSelect
            aria-label="Filter people"
            value={filter}
            onChange={(event) => setFilter(event.target.value as ClearanceState | "all")}
          >
            <NativeSelectOption value="all">Everyone</NativeSelectOption>
            {Object.entries(STATES).map(([value, { label }]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        }
        columns={[
          { header: "Person", cell: (row) => <TwoLine primary={row.name} secondary={`${row.type}, ${row.role}`} /> },
          {
            header: "Result",
            cell: (row) => <StatusBadge status={STATES[row.state].badge} label={STATES[row.state].label} />,
          },
          {
            header: "Why",
            cell: (row) => (
              <span className="text-muted-foreground block max-w-72 whitespace-normal">
                {row.reasons.join(". ") || "Check recorded and in date"}
              </span>
            ),
          },
          { header: "Starts", cell: (row) => formatDate(row.starts) },
          { header: "Checked", cell: (row) => formatDate(row.checkedOn) },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <Link
                className={cn(buttonVariants({ size: "sm", variant: row.state === "cleared" ? "ghost" : "outline" }))}
                href={row.href}
              >
                {row.state === "cleared" ? "Open" : "Sort out"}
              </Link>
            ),
          },
        ]}
      />

      <Alert>
        <ShieldCheck />
        <AlertTitle>Subcontractors now count too</AlertTitle>
        <AlertDescription>
          For work that starts from {formatDate(SUBCONTRACTOR_RULE_FROM, LONG)}, right-to-work checks also cover
          individual subcontractors. People who truly run their own separate business may be outside the rule. This page
          records your checks, it does not do them: follow the{" "}
          <a href={RIGHT_TO_WORK_GUIDE} target="_blank" rel="noreferrer">
            Home Office guide
          </a>{" "}
          for each person, before they start. A guide, not legal advice.
        </AlertDescription>
      </Alert>
    </>
  );
}
