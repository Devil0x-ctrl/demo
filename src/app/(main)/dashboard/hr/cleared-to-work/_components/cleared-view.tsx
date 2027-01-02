"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Download, ListChecks, ShieldCheck, UserPlus } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RIGHT_TO_WORK_GUIDE, SUBCONTRACTOR_RULE_FROM } from "@/lib/hr/clearance";
import { formatDate, todayKey } from "@/lib/hr/format";
import { getReadiness, type ReadyState } from "@/lib/hr/readiness";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";

const STATES: Record<ReadyState, { label: string; badge: string }> = {
  stop: { label: "Not cleared", badge: "expired" },
  review: { label: "Check right to work", badge: "review" },
  ending: { label: "Right to work ends soon", badge: "review" },
  papers: { label: "Papers missing", badge: "review" },
  cleared: { label: "Cleared", badge: "active" },
};
const LONG = { day: "numeric", month: "long", year: "numeric" } as const;

/** One answer for each person: can they start work today, and what proves it. */
export function ClearedView() {
  const { workspace, data, can } = useHr();
  const { canDownload, downloadExcel } = useDownload();
  const [filter, setFilter] = useState<ReadyState | "all">("all");

  if (!can.manageHr) {
    return <EmptyState title="Right-to-work records are private" description="Only HR can see them." />;
  }

  const today = todayKey();
  const rows = getReadiness(data, workspace.organisation.industry, today);
  const count = (...states: ReadyState[]) => rows.filter((row) => states.includes(row.state)).length;

  const downloadProof = () =>
    void downloadExcel(`cleared-to-work-${today}.xlsx`, [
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
            "Started before they were cleared",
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
            row.startedAnyway,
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
            "A list of the checks recorded in the app. Cleared means: right to work checked, a contract on record, and no recorded training, document or card that is out of date. Keep the original evidence of each check as well.",
          ],
        ],
      },
    ]);

  return (
    <>
      <PageHeader
        section="Compliance / Cleared to work"
        title="Cleared to work"
        description="Who can start work, who cannot yet, and the proof for each person. It looks at right to work, contracts, training and cards."
      >
        {canDownload && rows.length > 0 && (
          <Button variant="outline" onClick={downloadProof}>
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
          {
            label: "Check right to work",
            value: count("review", "ending"),
            note: "Incomplete, or ends within 60 days",
          },
          { label: "Papers missing", value: count("papers"), note: "Right to work is fine" },
          { label: "Cleared", value: count("cleared"), note: `Nothing missing, of ${rows.length} people` },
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
            onChange={(event) => setFilter(event.target.value as ReadyState | "all")}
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
                {[...row.reasons, row.startedAnyway].filter(Boolean).join(". ") || "Everything recorded is in place"}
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
        <ListChecks />
        <AlertTitle>What “Cleared” means</AlertTitle>
        <AlertDescription>
          The right-to-work check is recorded and in date, there is a contract on record, and no recorded document,
          training or certificate has run out. Building firms must also say if each person needs a skills card, such as
          CSCS, and when it runs out. The app cannot see a card or course that nobody has recorded, and a site may have
          its own rules.
        </AlertDescription>
      </Alert>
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
