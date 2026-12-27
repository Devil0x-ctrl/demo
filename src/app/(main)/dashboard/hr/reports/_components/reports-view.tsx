"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatMoneyWhole, todayKey } from "@/lib/hr/format";
import { departmentSummary, headcountTrend, isCurrentEmployee } from "@/lib/hr/metrics";

import { HrCharts } from "../../_components/hr-charts";
import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";

export function ReportsView() {
  const { data, can } = useHr();
  const { canDownload, download } = useDownload();
  if (!can.review) {
    return <EmptyState title="Reports are for managers" description="Ask HR if you need a figure from here." />;
  }

  const today = todayKey();
  const trend = headcountTrend(data, 12);
  const departments = departmentSummary(data);
  const leavers = trend.reduce((sum, month) => sum + month.leavers, 0);
  const average = trend.reduce((sum, month) => sum + month.headcount, 0) / trend.length;

  return (
    <>
      <PageHeader
        section="People & compliance / Reports"
        title="HR reports"
        description="Live figures from your employee, leave and pay records."
      >
        {canDownload && (
          <>
            <Button
              variant="outline"
              onClick={() =>
                void download(`departments-${today}.csv`, [
                  [
                    "Department",
                    "People",
                    "Leave days this year",
                    ...(can.viewPay ? ["Annual salaries", "Hourly paid"] : []),
                  ],
                  ...departments.map((row) => [
                    row.department,
                    row.people,
                    row.leaveDays,
                    ...(can.viewPay ? [row.annualSalaries, row.hourlyPaid] : []),
                  ]),
                ])
              }
            >
              <Download data-icon="inline-start" />
              Export departments
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                void download(`headcount-${today}.csv`, [
                  ["Month", "Headcount", "Starters", "Leavers"],
                  ...trend.map((row) => [row.month, row.headcount, row.starters, row.leavers]),
                ])
              }
            >
              <Download data-icon="inline-start" />
              Export headcount
            </Button>
          </>
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Headcount", value: data.employees.filter((row) => isCurrentEmployee(row)).length },
          {
            label: "Turnover, last 12 months",
            value: average ? `${((leavers / average) * 100).toFixed(1)}%` : "—",
            note: "Leavers divided by average headcount",
          },
          { label: "Starters, last 12 months", value: trend.reduce((sum, month) => sum + month.starters, 0) },
          { label: "Leave days this year", value: departments.reduce((sum, row) => sum + row.leaveDays, 0) },
        ]}
      />
      <HrCharts all />
      <RecordTable
        title="Departments"
        rows={departments.map((row) => ({ ...row, id: row.department }))}
        emptyTitle="Nothing to report yet"
        emptyDescription="Add employees to see figures by department."
        columns={[
          { header: "Department", cell: (row) => row.department },
          { header: "People", align: "right", cell: (row) => row.people },
          { header: "Leave days this year", align: "right", cell: (row) => row.leaveDays },
          ...(can.viewPay
            ? [
                {
                  header: "Annual salaries",
                  align: "right" as const,
                  cell: (row: (typeof departments)[number]) => formatMoneyWhole(row.annualSalaries),
                },
                {
                  header: "Hourly paid",
                  align: "right" as const,
                  cell: (row: (typeof departments)[number]) => row.hourlyPaid,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}
