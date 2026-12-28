"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { CircleAlert, CircleCheck, Clock3, Download, Minus, Plus } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDate, todayKey } from "@/lib/hr/format";
import { SAFETY_COLUMNS, type SafetyCell, safetyProperties, safetyRow } from "@/lib/hr/lettings/safety";
import type { WorkRecord } from "@/lib/hr/types";
import { findModule, workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";
import { WorkFormButton } from "../../work/_components/work-form";
import { LettingsGate } from "./lettings-gate";

const STATES = {
  ok: { icon: CircleCheck, label: "In date", className: "text-muted-foreground" },
  soon: { icon: Clock3, label: "Due soon", className: "" },
  late: { icon: CircleAlert, label: "Late", className: "text-destructive font-medium" },
  missing: { icon: CircleAlert, label: "Missing", className: "text-destructive font-medium" },
  none: { icon: Minus, label: "Not needed", className: "text-muted-foreground" },
};

function Cell({ cell, home }: Readonly<{ cell: SafetyCell; home: WorkRecord }>) {
  const { icon: Icon, label, className } = STATES[cell.state];
  if (cell.state === "none") {
    return (
      <span className={className}>
        <Icon className="size-4" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <Link
      className={cn("flex items-center gap-1.5 whitespace-nowrap underline-offset-4 hover:underline", className)}
      href={cell.job ? workUrl("planned_work", cell.job.id) : workUrl("properties", home.id)}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}:</span>
      {cell.due ? formatDate(cell.due) : label}
    </Link>
  );
}

function Grid() {
  const { data, can } = useHr();
  const { canDownload, download } = useDownload();
  const isPhone = useIsMobile();
  const [onlyProblems, setOnlyProblems] = useState(false);
  const today = todayKey();
  const records = data.industry_records;
  const rows = safetyProperties(records).map((home) => ({ home, cells: safetyRow(home, records, today) }));
  const isProblem = (cell: SafetyCell) => cell.state === "late" || cell.state === "missing";
  const shown = rows.filter(
    ({ cells }) => !onlyProblems || cells.some((cell) => isProblem(cell) || cell.state === "soon"),
  );
  const all = rows.flatMap(({ cells }) => cells);
  const planned = findModule("planned_work");

  return (
    <>
      <PageHeader
        section="Repairs & safety"
        title="Safety dates"
        description="Every home and every check on one page. Each date is when the check runs out."
      >
        {canDownload && rows.length > 0 && (
          <Button
            variant="outline"
            onClick={() =>
              void download(`safety-dates-${today}.csv`, [
                ["Property", ...SAFETY_COLUMNS.map((column) => column.label)],
                ...rows.map(({ home, cells }) => [
                  home.title,
                  ...cells.map((cell) => (cell.state === "none" ? "" : (cell.due ?? "Missing"))),
                ]),
              ])
            }
          >
            <Download data-icon="inline-start" />
            Export
          </Button>
        )}
        {can.manageWork && planned && rows.length > 0 && (
          <WorkFormButton
            module={planned}
            label={
              <>
                <Plus data-icon="inline-start" />
                New planned job
              </>
            }
          />
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Homes and blocks", value: rows.length },
          { label: "Late", value: all.filter((cell) => cell.state === "late").length },
          { label: "Missing", value: all.filter((cell) => cell.state === "missing").length },
          { label: "Due within 30 days", value: all.filter((cell) => cell.state === "soon").length },
        ]}
      />
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-4">
          <EmptyState title="Start with a property" description="Its safety dates show here as soon as you add it." />
          <Link className={buttonVariants()} href={workUrl("properties")}>
            Open properties
          </Link>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All homes</CardTitle>
            <CardDescription>
              Gas is needed every year, electrics every 5 years and an energy certificate every 10. Choose a date to
              change it.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={onlyProblems ? "ghost" : "secondary"}
                aria-pressed={!onlyProblems}
                onClick={() => setOnlyProblems(false)}
              >
                All
              </Button>
              <Button
                size="sm"
                variant={onlyProblems ? "secondary" : "ghost"}
                aria-pressed={onlyProblems}
                onClick={() => setOnlyProblems(true)}
              >
                Needs attention
              </Button>
            </div>
            {shown.length === 0 && (
              <EmptyState title="All in date" description="Nothing is late, missing or due soon." />
            )}
            {shown.length > 0 && isPhone && (
              <ul className="flex flex-col gap-3 text-sm">
                {shown.map(({ home, cells }) => (
                  <li key={home.id} className="flex flex-col gap-2 rounded-lg border p-3">
                    <Link className="font-medium" href={workUrl("properties", home.id)}>
                      {home.title}
                    </Link>
                    {cells
                      .filter((cell) => cell.state !== "none")
                      .map((cell) => (
                        <div key={cell.id} className="flex justify-between gap-4">
                          <span className="text-muted-foreground">
                            {SAFETY_COLUMNS.find((column) => column.id === cell.id)?.label}
                          </span>
                          <Cell cell={cell} home={home} />
                        </div>
                      ))}
                  </li>
                ))}
              </ul>
            )}
            {shown.length > 0 && !isPhone && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Property</TableHead>
                    {SAFETY_COLUMNS.map((column) => (
                      <TableHead key={column.id}>{column.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map(({ home, cells }) => (
                    <TableRow key={home.id}>
                      <TableCell className="min-w-40 font-medium whitespace-normal">
                        <Link className="hover:underline" href={workUrl("properties", home.id)}>
                          {home.title}
                        </Link>
                      </TableCell>
                      {cells.map((cell) => (
                        <TableCell key={cell.id}>
                          <Cell cell={cell} home={home} />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

export function SafetyGrid() {
  return (
    <LettingsGate>
      <Grid />
    </LettingsGate>
  );
}
