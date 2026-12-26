"use client";

import { Check, Clock3, LogIn, LogOut, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, formatDate, formatTime, startOfWeek, todayKey, ukTimestamp } from "@/lib/hr/format";
import { timesheetHours } from "@/lib/hr/metrics";
import type { Timesheet } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

function toTimes(values: FormValues) {
  const endDate = values.end <= values.start ? addDays(values.work_date, 1) : values.work_date;
  return {
    work_date: values.work_date,
    clock_in: ukTimestamp(values.work_date, values.start),
    clock_out: ukTimestamp(endDate, values.end),
    break_minutes: Number(values.break_minutes),
    task: values.task || null,
  };
}

const TIME_FIELDS: FieldDefinition[] = [
  { name: "work_date", label: "Date", type: "date", required: true },
  { name: "start", label: "Start", type: "time", required: true },
  { name: "end", label: "Finish", type: "time", required: true, help: "An earlier time means the next day." },
  { name: "break_minutes", label: "Unpaid break (minutes)", type: "number", min: 0, max: 720, required: true },
  { name: "task", label: "Work done", wide: true },
];

function validateTimes(values: FormValues) {
  if (values.work_date > todayKey()) return "You can only record time already worked.";
  if (timesheetHours(toTimes(values) as Timesheet) <= 0) return "The break is longer than the shift.";
  return null;
}

export function AttendanceView() {
  const { data, can, ownEmployeeId, insert, update } = useHr();
  const { requestOptions, nameOf } = usePeople();
  const today = todayKey();
  const week = startOfWeek(today);
  const openClock = data.timesheets.find((row) => row.employee_id === ownEmployeeId && row.clock_in && !row.clock_out);
  const submitted = data.timesheets.filter((row) => row.status === "submitted");
  const order = { submitted: 0, rejected: 1, draft: 2, approved: 3 };
  const rows = [...data.timesheets].sort(
    (a, b) => order[a.status] - order[b.status] || b.work_date.localeCompare(a.work_date),
  );

  return (
    <>
      <PageHeader
        section="Workforce / Time"
        title="Attendance & timesheets"
        description="Clock in and out, record hours and approve them. Approved hours feed payroll for hourly staff."
      >
        {requestOptions.length > 0 && (
          <RecordDialog
            label={
              <>
                <Clock3 data-icon="inline-start" />
                Record hours
              </>
            }
            title="Record hours"
            fields={[
              { name: "employee_id", label: "Employee", type: "select", required: true, options: requestOptions },
              ...TIME_FIELDS,
            ]}
            initial={{
              employee_id: ownEmployeeId ?? requestOptions[0].value,
              work_date: today,
              start: "09:00",
              end: "17:00",
              break_minutes: 30,
            }}
            validate={validateTimes}
            submitLabel="Submit for approval"
            onSubmit={async (values) =>
              Boolean(
                await insert(
                  "timesheets",
                  [{ employee_id: values.employee_id, ...toTimes(values), status: "submitted", review_note: null }],
                  "Hours submitted",
                ),
              )
            }
          />
        )}
      </PageHeader>

      {ownEmployeeId && (
        <Card>
          <CardHeader>
            <CardTitle>{openClock ? "You are clocked in" : "Your time clock"}</CardTitle>
            <CardDescription>
              {openClock
                ? `Started ${formatDate(openClock.work_date)} at ${formatTime(openClock.clock_in)}. Clocking out submits your hours.`
                : "Clock in when you start work."}
            </CardDescription>
            <CardAction>
              {openClock ? (
                <Button
                  onClick={() =>
                    void update(
                      "timesheets",
                      openClock.id,
                      { clock_out: new Date().toISOString(), status: "submitted" },
                      "Clocked out",
                    )
                  }
                >
                  <LogOut data-icon="inline-start" />
                  Clock out
                </Button>
              ) : (
                <Button
                  onClick={() =>
                    void insert(
                      "timesheets",
                      [
                        {
                          employee_id: ownEmployeeId,
                          work_date: today,
                          clock_in: new Date().toISOString(),
                          clock_out: null,
                          break_minutes: 0,
                          task: null,
                          status: "draft",
                          review_note: null,
                        },
                      ],
                      "Clocked in",
                    )
                  }
                >
                  <LogIn data-icon="inline-start" />
                  Clock in
                </Button>
              )}
            </CardAction>
          </CardHeader>
        </Card>
      )}

      <StatGrid
        stats={[
          {
            label: "Hours this week",
            value: data.timesheets
              .filter((row) => row.work_date >= week)
              .reduce((sum, row) => sum + timesheetHours(row), 0)
              .toFixed(1),
          },
          { label: "Awaiting approval", value: submitted.length },
          { label: "Clocked in now", value: data.timesheets.filter((row) => row.clock_in && !row.clock_out).length },
          { label: "Returned", value: data.timesheets.filter((row) => row.status === "rejected").length },
        ]}
      />

      <RecordTable
        title="Timesheets"
        rows={rows}
        emptyTitle="No hours recorded"
        emptyDescription="Clock in or record hours to get started."
        searchText={(row) => `${nameOf(row.employee_id)} ${row.task ?? ""} ${row.status}`}
        toolbar={
          can.reviewTimesheets &&
          submitted.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                for (const row of submitted) void update("timesheets", row.id, { status: "approved" });
              }}
            >
              Approve all {submitted.length}
            </Button>
          )
        }
        columns={[
          { header: "Employee", cell: (row) => <TwoLine primary={nameOf(row.employee_id)} secondary={row.task} /> },
          { header: "Date", cell: (row) => formatDate(row.work_date) },
          {
            header: "Time",
            cell: (row) => (
              <TwoLine
                primary={`${formatTime(row.clock_in)}–${row.clock_out ? formatTime(row.clock_out) : "now"}`}
                secondary={`${row.break_minutes} min break`}
              />
            ),
          },
          { header: "Hours", align: "right", cell: (row) => timesheetHours(row).toFixed(2) },
          {
            header: "Status",
            cell: (row) => (
              <TwoLine
                primary={<StatusBadge status={row.status} label={row.status === "rejected" ? "Returned" : undefined} />}
                secondary={row.review_note}
              />
            ),
          },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                {row.status === "submitted" && can.reviewTimesheets && (
                  <>
                    <Button
                      size="sm"
                      onClick={() =>
                        void update(
                          "timesheets",
                          row.id,
                          { status: "approved", review_note: null },
                          "Timesheet approved",
                        )
                      }
                    >
                      <Check data-icon="inline-start" />
                      Approve
                    </Button>
                    <RecordDialog
                      label={
                        <>
                          <RotateCcw data-icon="inline-start" />
                          Return
                        </>
                      }
                      title="Return this timesheet"
                      fields={[{ name: "note", label: "What needs changing?", type: "textarea", required: true }]}
                      submitLabel="Return timesheet"
                      buttonProps={{ size: "sm", variant: "outline" }}
                      onSubmit={async (values) =>
                        Boolean(
                          await update(
                            "timesheets",
                            row.id,
                            { status: "rejected", review_note: values.note },
                            "Timesheet returned",
                          ),
                        )
                      }
                    />
                  </>
                )}
                {row.clock_out &&
                  ["draft", "rejected"].includes(row.status) &&
                  (can.reviewTimesheets || row.employee_id === ownEmployeeId) && (
                    <RecordDialog
                      label="Correct and resubmit"
                      title="Correct hours"
                      fields={TIME_FIELDS}
                      initial={{
                        ...row,
                        start: formatTime(row.clock_in),
                        end: formatTime(row.clock_out),
                      }}
                      validate={validateTimes}
                      submitLabel="Resubmit"
                      buttonProps={{ size: "sm", variant: "outline" }}
                      onSubmit={async (values) =>
                        Boolean(
                          await update(
                            "timesheets",
                            row.id,
                            { ...toTimes(values), status: "submitted" },
                            "Hours resubmitted",
                          ),
                        )
                      }
                    />
                  )}
              </RowActions>
            ),
          },
        ]}
      />
    </>
  );
}
