"use client";

import { useState } from "react";

import { CalendarPlus, Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { holidaysBetween } from "@/lib/hr/bank-holidays";
import { addDays, formatDate, titleCase, todayKey } from "@/lib/hr/format";
import { approvedLeaveBetween, countWorkingDays, leaveBalance, overlaps } from "@/lib/hr/metrics";
import type { LeaveRequest, LeaveStatus } from "@/lib/hr/types";

import { CalendarLinkButton } from "../../_components/calendar-link";
import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";
import { useBankHolidays } from "../../_components/use-bank-holidays";
import { usePeople } from "../../_components/use-people";

const FILTERS: (LeaveStatus | "all")[] = ["all", "pending", "approved", "declined", "cancelled"];

export function LeaveView() {
  const { data, can, ownEmployeeId, insert, update } = useHr();
  const { current, requestOptions, nameOf } = usePeople();
  const [filter, setFilter] = useState<LeaveStatus | "all">("all");
  const bank = useBankHolidays();
  const closed = new Set(bank.holidays.map((holiday) => holiday.date));
  const today = todayKey();
  const typeName = (id: string) => data.leave_types.find((type) => type.id === id)?.name ?? "Leave";
  const annual = data.leave_types.find((type) => type.annual_allowance_days !== null);
  const rows = data.leave_requests
    .filter((request) => filter === "all" || request.status === filter)
    .sort((a, b) => b.starts_on.localeCompare(a.starts_on));

  const decide = (request: LeaveRequest, status: LeaveStatus, note: string | null = null) =>
    update("leave_requests", request.id, { status, review_note: note }, `Leave ${titleCase(status).toLowerCase()}`);

  return (
    <>
      <PageHeader
        section="Workforce / Time off"
        title="Leave & absence"
        description="Request time off, review requests and see how much leave each person has left."
      >
        <CalendarLinkButton />
        {requestOptions.length > 0 && (
          <RecordDialog
            label={
              <>
                <CalendarPlus data-icon="inline-start" />
                Request leave
              </>
            }
            title="Request leave"
            description={
              bank.ready
                ? "Weekends and bank holidays are not counted."
                : "Weekends are not counted. Bank holidays are, so leave them out of the dates."
            }
            note={(values) => {
              if (!values.starts_on || !values.ends_on || values.ends_on < values.starts_on) return null;
              const days = countWorkingDays(values.starts_on, values.ends_on, closed);
              const skipped = holidaysBetween(bank.holidays, values.starts_on, values.ends_on);
              const parts = [`${days} working day${days === 1 ? "" : "s"}`];
              if (skipped.length > 0) parts.push(`Not counted: ${skipped.map((holiday) => holiday.title).join(", ")}`);
              const { remaining, pending } = leaveBalance(
                data,
                values.employee_id,
                values.leave_type_id,
                values.starts_on.slice(0, 4),
              );
              if (remaining !== null) {
                const left = remaining - pending;
                const over = days - left;
                parts.push(
                  over > 0
                    ? `That is ${over} more than the ${Math.max(0, left)} left this year. You can still ask`
                    : `${left - days} left after this`,
                );
              }
              return `${parts.join(". ")}.`;
            }}
            fields={[
              { name: "employee_id", label: "Employee", type: "select", required: true, options: requestOptions },
              {
                name: "leave_type_id",
                label: "Leave type",
                type: "select",
                required: true,
                options: data.leave_types.map((type) => ({ value: type.id, label: type.name })),
              },
              { name: "starts_on", label: "First day", type: "date", required: true },
              { name: "ends_on", label: "Last day", type: "date", required: true },
              {
                name: "reason",
                label: "Note for your manager",
                type: "textarea",
                placeholder: "Optional. Avoid medical details.",
              },
            ]}
            initial={{
              employee_id: ownEmployeeId ?? requestOptions[0].value,
              leave_type_id: annual?.id,
              starts_on: today,
              ends_on: today,
            }}
            validate={(values) => {
              if (values.ends_on < values.starts_on) return "The last day is before the first day.";
              if (values.ends_on > addDays(values.starts_on, 366)) return "Choose dates within one year.";
              if (countWorkingDays(values.starts_on, values.ends_on, closed) === 0)
                return "Those dates have no working days.";
              const clash = data.leave_requests.some(
                (request) =>
                  request.employee_id === values.employee_id &&
                  ["pending", "approved"].includes(request.status) &&
                  overlaps(request, values.starts_on, values.ends_on),
              );
              return clash ? "This person already has leave on some of those dates." : null;
            }}
            submitLabel="Send request"
            onSubmit={async (values) =>
              Boolean(
                await insert(
                  "leave_requests",
                  [
                    {
                      employee_id: values.employee_id,
                      leave_type_id: values.leave_type_id,
                      starts_on: values.starts_on,
                      ends_on: values.ends_on,
                      requested_days: countWorkingDays(values.starts_on, values.ends_on, closed),
                      reason: values.reason || null,
                      status: "pending",
                      review_note: null,
                    },
                  ],
                  "Leave request sent",
                ),
              )
            }
          />
        )}
      </PageHeader>

      <StatGrid
        stats={[
          { label: "Awaiting review", value: data.leave_requests.filter((row) => row.status === "pending").length },
          { label: "Off today", value: approvedLeaveBetween(data, today, today).length },
          {
            label: "Approved and upcoming",
            value: data.leave_requests.filter((row) => row.status === "approved" && row.starts_on > today).length,
          },
          { label: "All requests", value: data.leave_requests.length },
        ]}
      />

      <RecordTable
        title="Requests"
        rows={rows}
        emptyTitle="No leave requests"
        emptyDescription="Requests appear here as soon as they are sent."
        searchText={(row) => `${nameOf(row.employee_id)} ${typeName(row.leave_type_id)}`}
        toolbar={
          <NativeSelect
            aria-label="Filter by status"
            value={filter}
            onChange={(event) => setFilter(event.target.value as LeaveStatus | "all")}
          >
            {FILTERS.map((status) => (
              <NativeSelectOption key={status} value={status}>
                {status === "all" ? "All statuses" : titleCase(status)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        }
        columns={[
          {
            header: "Employee",
            cell: (row) => <TwoLine primary={nameOf(row.employee_id)} secondary={typeName(row.leave_type_id)} />,
          },
          {
            header: "Dates",
            cell: (row) => (
              <TwoLine
                primary={`${formatDate(row.starts_on)} – ${formatDate(row.ends_on)}`}
                secondary={`${Number(row.requested_days)} working days`}
              />
            ),
          },
          { header: "Note", cell: (row) => <TwoLine primary={row.reason ?? "—"} secondary={row.review_note} /> },
          { header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                {row.status === "pending" && can.review && (
                  <>
                    <Button size="sm" onClick={() => void decide(row, "approved")}>
                      <Check data-icon="inline-start" />
                      Approve
                    </Button>
                    <RecordDialog
                      label={
                        <>
                          <X data-icon="inline-start" />
                          Decline
                        </>
                      }
                      title="Decline this request"
                      fields={[{ name: "note", label: "Reason", type: "textarea", required: true }]}
                      submitLabel="Decline request"
                      buttonProps={{ size: "sm", variant: "outline" }}
                      onSubmit={async (values) => Boolean(await decide(row, "declined", values.note))}
                    />
                  </>
                )}
                {((row.status === "approved" && can.review) ||
                  (row.status === "pending" && row.employee_id === ownEmployeeId)) && (
                  <ConfirmButton
                    label="Cancel leave"
                    title="Cancel this leave?"
                    description="The days go back to the employee's balance."
                    confirmLabel="Cancel leave"
                    onConfirm={() => decide(row, "cancelled")}
                  />
                )}
              </RowActions>
            ),
          },
        ]}
      />

      {annual && (
        <RecordTable
          title={`${annual.name} balances`}
          description={`Calendar year ${today.slice(0, 4)}, based on ${annual.annual_allowance_days} days for everyone. Check part-time and part-year entitlements separately.`}
          rows={current}
          emptyTitle="No employees"
          emptyDescription="Balances appear once employees are added."
          columns={[
            { header: "Employee", cell: (row) => nameOf(row.id) },
            { header: "Used", align: "right", cell: (row) => leaveBalance(data, row.id, annual.id).used },
            { header: "Awaiting review", align: "right", cell: (row) => leaveBalance(data, row.id, annual.id).pending },
            { header: "Remaining", align: "right", cell: (row) => leaveBalance(data, row.id, annual.id).remaining },
          ]}
        />
      )}
    </>
  );
}
