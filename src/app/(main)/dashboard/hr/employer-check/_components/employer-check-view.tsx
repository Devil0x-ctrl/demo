"use client";

import Link from "next/link";

import { cn } from "cn";
import { CircleAlert, CircleCheck, Download, ExternalLink, Scale } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LAW_CHECK, LAW_CHECK_DAYS } from "@/config/law-checks";
import { getEmployerChecks, getServiceReviews, RULES_CHECKED_ON } from "@/lib/hr/employer-check";
import { daysBetween, formatDate, todayKey } from "@/lib/hr/format";
import { fullName } from "@/lib/hr/metrics";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, StatusBadge, TwoLine } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { useDownload } from "../../_components/use-download";
import { usePeople } from "../../_components/use-people";

const NAMES_SHOWN = 4;

export function EmployerCheckView() {
  const { data, can, update } = useHr();
  const { canDownload, download } = useDownload();
  const { find } = usePeople();
  const today = todayKey();

  if (!can.manageHr) {
    return <EmptyState title="This page is for HR" description="Ask HR if you have a question about your rights." />;
  }

  const checks = getEmployerChecks(data);
  const passed = checks.filter((check) => check.passed).length;
  const reviews = getServiceReviews(data);

  const exportHoliday = () => {
    const annual = data.leave_types.filter((type) => type.annual_allowance_days !== null);
    void download(`holiday-records-${today}.csv`, [
      ["Employee number", "Employee", "Leave type", "First day", "Last day", "Working days", "Status"],
      ...data.leave_requests
        .filter((request) => annual.some((type) => type.id === request.leave_type_id))
        .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
        .map((request) => {
          const person = find(request.employee_id);
          return [
            person?.employee_number ?? "",
            fullName(person),
            annual.find((type) => type.id === request.leave_type_id)?.name ?? "",
            request.starts_on,
            request.ends_on,
            Number(request.requested_days),
            request.status,
          ];
        }),
    ]);
  };

  return (
    <>
      <PageHeader
        section="Compliance / Employer check"
        title="UK employer check"
        description="See what UK employment law expects, where your records fall short, and what to do next."
      >
        {canDownload && (
          <Button variant="outline" onClick={exportHoliday}>
            <Download data-icon="inline-start" />
            Export holiday records
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>
            {passed} of {checks.length} checks look good
          </CardTitle>
          <CardDescription>Worked out from the records in this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={(passed / checks.length) * 100} aria-label="Checks that look good" />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {[...checks]
          .sort((a, b) => Number(a.passed) - Number(b.passed))
          .map((check) => (
            <Card key={check.id}>
              <CardHeader>
                <CardTitle>{check.title}</CardTitle>
                <CardDescription>{check.why}</CardDescription>
                <CardAction>
                  <Badge variant={check.passed ? "secondary" : "destructive"}>
                    {check.passed ? <CircleCheck /> : <CircleAlert />}
                    {check.passed ? "Looks good" : "To do"}
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-1">
                <p className="font-medium">{check.result}</p>
                {check.people.length > 0 && (
                  <p className="text-muted-foreground text-sm">
                    {check.people.slice(0, NAMES_SHOWN).join(", ")}
                    {check.people.length > NAMES_SHOWN && ` and ${check.people.length - NAMES_SHOWN} more`}
                  </p>
                )}
              </CardContent>
              <CardFooter className="justify-between gap-2">
                <Link
                  className={cn(buttonVariants({ size: "sm", variant: check.passed ? "outline" : "default" }))}
                  href={check.action.href}
                >
                  {check.action.label}
                </Link>
                <a
                  className={cn(buttonVariants({ size: "sm", variant: "ghost" }))}
                  href={check.source.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {check.source.label}
                  <ExternalLink data-icon="inline-end" />
                </a>
              </CardFooter>
            </Card>
          ))}
      </div>

      <RecordTable
        title="Six-month reviews"
        description={`Anyone on probation who reaches six months in the next 90 days, or already has. Leave at least a week for legal notice, because it counts as time worked.`}
        rows={reviews.map((review) => ({ ...review, id: review.person.id }))}
        emptyTitle="No reviews due"
        emptyDescription="People on probation appear here about three months before they reach six months' service."
        columns={[
          {
            header: "Employee",
            cell: (row) => <TwoLine primary={fullName(row.person)} secondary={row.person.job_title} />,
          },
          { header: "Started", cell: (row) => formatDate(row.person.start_date) },
          {
            header: "Six months",
            cell: (row) => (
              <TwoLine
                primary={formatDate(row.sixMonths)}
                secondary={row.daysLeft < 0 ? "Already passed" : `${row.daysLeft} days left`}
              />
            ),
          },
          { header: "Status", cell: (row) => <StatusBadge status={row.person.employment_status} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              row.person.employment_status === "probation" && (
                <RowActions>
                  <ConfirmButton
                    label="Confirm in post"
                    title={`Confirm ${fullName(row.person)} in post?`}
                    description="Their status changes from probation to active. Tell them in writing as well."
                    confirmLabel="Confirm in post"
                    buttonProps={{ variant: "outline" }}
                    onConfirm={() =>
                      update("employees", row.person.id, { employment_status: "active" }, "Probation completed")
                    }
                  />
                </RowActions>
              ),
          },
        ]}
      />

      <Alert>
        <Scale />
        <AlertTitle>A guide, not legal advice</AlertTitle>
        <AlertDescription>
          Rules for England, Scotland and Wales, last compared with Acas and GOV.UK on {formatDate(RULES_CHECKED_ON)}
          {LAW_CHECK.checkedBy && ` by ${LAW_CHECK.checkedBy}`}.
          {daysBetween(RULES_CHECKED_ON, todayKey()) > LAW_CHECK_DAYS &&
            " That is over a month ago, so check the official page too."}
          Northern Ireland has different rules. A good result does not prove that you comply.
        </AlertDescription>
      </Alert>
    </>
  );
}
