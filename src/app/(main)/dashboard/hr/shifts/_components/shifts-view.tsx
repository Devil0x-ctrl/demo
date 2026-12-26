"use client";

import { Button } from "@/components/ui/button";
import { formatDate, formatTime, toDateKey, todayKey } from "@/lib/hr/format";
import { shiftHours } from "@/lib/hr/metrics";

import { CalendarLinkButton } from "../../_components/calendar-link";
import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";
import { shiftConflict, shiftFields, shiftInitial, toShift } from "../../_components/shift-form";
import { usePeople } from "../../_components/use-people";

export function ShiftsView() {
  const { workspace, data, can, insert, update } = useHr();
  const { options, nameOf } = usePeople();
  const fields = shiftFields(options, workspace.organisation.industry);
  const today = todayKey();
  const upcoming = data.shifts.filter((shift) => toDateKey(new Date(shift.starts_at)) >= today);
  const past = data.shifts.filter((shift) => toDateKey(new Date(shift.starts_at)) < today);
  // Next shift first, then the most recent past ones.
  const rows = [
    ...upcoming.sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    ...past.sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
  ];

  return (
    <>
      <PageHeader
        section="Workforce / Shifts"
        title="Shifts"
        description="Every shift as a list. Changes here also show on the weekly rota."
      >
        <CalendarLinkButton />
        {can.review && (
          <RecordDialog
            label="Add shift"
            title="Add shift"
            fields={fields}
            initial={{ date: today, start: "09:00", end: "17:00", unpaid_break_minutes: 30 }}
            validate={(values) => shiftConflict(data, values)}
            onSubmit={async (values) =>
              Boolean(await insert("shifts", [{ ...toShift(values), status: "draft" }], "Draft shift added"))
            }
          />
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Upcoming", value: upcoming.filter((shift) => shift.status !== "cancelled").length },
          { label: "Drafts to publish", value: upcoming.filter((shift) => shift.status === "draft").length },
          { label: "Cancelled", value: data.shifts.filter((shift) => shift.status === "cancelled").length },
        ]}
      />
      <RecordTable
        title="All shifts"
        rows={rows}
        emptyTitle="No shifts yet"
        emptyDescription="Add a shift here, or fill a whole week from the rota."
        searchText={(row) => [nameOf(row.employee_id), row.role_title, row.location].join(" ")}
        columns={[
          {
            header: "Employee",
            cell: (row) => <TwoLine primary={nameOf(row.employee_id)} secondary={row.role_title} />,
          },
          {
            header: "When",
            cell: (row) => (
              <TwoLine
                primary={formatDate(toDateKey(new Date(row.starts_at)))}
                secondary={`${formatTime(row.starts_at)}–${formatTime(row.ends_at)}`}
              />
            ),
          },
          { header: "Location", cell: (row) => row.location ?? "—" },
          { header: "Hours", align: "right", cell: (row) => shiftHours(row).toFixed(2) },
          { header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              can.review &&
              row.status !== "cancelled" && (
                <RowActions>
                  {row.status === "draft" && (
                    <Button
                      size="sm"
                      onClick={() => void update("shifts", row.id, { status: "published" }, "Shift published")}
                    >
                      Publish
                    </Button>
                  )}
                  <RecordDialog
                    label="Edit"
                    title="Edit shift"
                    fields={fields}
                    initial={shiftInitial(row)}
                    validate={(values) => shiftConflict(data, values, row.id)}
                    buttonProps={{ size: "sm", variant: "ghost" }}
                    onSubmit={async (values) =>
                      Boolean(await update("shifts", row.id, toShift(values), "Shift updated"))
                    }
                  />
                  <ConfirmButton
                    label="Cancel"
                    title="Cancel this shift?"
                    description="It comes off the rota. Nobody is notified automatically, so tell the employee."
                    confirmLabel="Cancel shift"
                    onConfirm={() => update("shifts", row.id, { status: "cancelled" }, "Shift cancelled")}
                  />
                </RowActions>
              ),
          },
        ]}
      />
    </>
  );
}
