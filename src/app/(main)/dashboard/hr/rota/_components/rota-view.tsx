"use client";

import { useState } from "react";

import { ChevronLeft, ChevronRight, Plus, Send, WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { addDays, formatDate, formatTime, startOfWeek, toDateKey, todayKey } from "@/lib/hr/format";
import { isOnLeave, shiftHours } from "@/lib/hr/metrics";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { RecordDialog } from "../../_components/record-dialog";
import { shiftConflict, shiftFields, toShift } from "../../_components/shift-form";
import { usePeople } from "../../_components/use-people";

export function RotaView() {
  const { workspace, data, can, insert, update } = useHr();
  const { current, options } = usePeople();
  const [week, setWeek] = useState(() => startOfWeek(todayKey()));
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const shifts = data.shifts.filter(
    (shift) => shift.status !== "cancelled" && days.includes(toDateKey(new Date(shift.starts_at))),
  );
  const drafts = shifts.filter((shift) => shift.status === "draft");
  const fields = shiftFields(options, workspace.organisation.industry);
  const defaults = { start: "09:00", end: "17:00", unpaid_break_minutes: 30 };

  const publishAll = async () => {
    const results = await Promise.all(drafts.map((shift) => update("shifts", shift.id, { status: "published" })));
    const published = results.filter(Boolean).length;
    if (published > 0) toast.add({ type: "success", title: `${published} shifts published` });
  };

  // Shares weekday cover evenly, skipping anyone on leave or already working that day.
  const fillWeek = async (values: Record<string, string>) => {
    const target = Number(values.people);
    const team = current.filter((person) => !values.department || person.department === values.department);
    const hours = new Map(team.map((person) => [person.id, 0]));
    for (const shift of shifts) {
      if (hours.has(shift.employee_id)) {
        hours.set(shift.employee_id, (hours.get(shift.employee_id) ?? 0) + shiftHours(shift));
      }
    }
    const additions = days.slice(0, 5).flatMap((date) => {
      const working = new Set(
        shifts.filter((shift) => toDateKey(new Date(shift.starts_at)) === date).map((shift) => shift.employee_id),
      );
      const covered = team.filter((person) => working.has(person.id)).length;
      return team
        .filter((person) => !working.has(person.id) && !isOnLeave(data, person.id, date))
        .sort((a, b) => (hours.get(a.id) ?? 0) - (hours.get(b.id) ?? 0))
        .slice(0, Math.max(0, target - covered))
        .map((person) => {
          const shift = {
            ...toShift({ ...values, employee_id: person.id, date, unpaid_break_minutes: "30" }),
            role_title: person.job_title,
            location: person.location,
            status: "draft" as const,
          };
          hours.set(person.id, (hours.get(person.id) ?? 0) + shiftHours({ ...shift, id: "" }));
          return shift;
        });
    });
    if (additions.length === 0) {
      toast.add({ title: "Nothing to add", description: "The week already has that cover, or nobody is free." });
      return true;
    }
    return Boolean(await insert("shifts", additions, `${additions.length} draft shifts added`));
  };

  const departments = [...new Set(current.map((person) => person.department).filter((name) => name !== null))].sort();

  return (
    <>
      <PageHeader
        section="Workforce / Planning"
        title="Rota & scheduling"
        description="Plan the week, check cover, then publish. Staff only see published shifts."
      >
        {can.review && (
          <>
            <RecordDialog
              label={
                <>
                  <WandSparkles data-icon="inline-start" />
                  Fill the week
                </>
              }
              title="Fill the week"
              description="Adds draft shifts, Monday to Friday, until each day reaches your target."
              fields={[
                { name: "people", label: "People needed each day", type: "number", min: 1, max: 200, required: true },
                {
                  name: "department",
                  label: "Department",
                  type: "select",
                  options: departments.map((name) => ({ value: name, label: name })),
                  help: "Not set means everyone.",
                },
                { name: "start", label: "Start", type: "time", required: true },
                { name: "end", label: "Finish", type: "time", required: true },
              ]}
              initial={{ ...defaults, people: 3 }}
              submitLabel="Add draft shifts"
              buttonProps={{ variant: "outline" }}
              onSubmit={fillWeek}
            />
            <Button variant="outline" disabled={drafts.length === 0} onClick={() => void publishAll()}>
              <Send data-icon="inline-start" />
              Publish {drafts.length} drafts
            </Button>
            <RecordDialog
              label={
                <>
                  <Plus data-icon="inline-start" />
                  Add shift
                </>
              }
              title="Add shift"
              fields={fields}
              initial={{ ...defaults, date: week }}
              validate={(values) => shiftConflict(data, values)}
              onSubmit={async (values) =>
                Boolean(await insert("shifts", [{ ...toShift(values), status: "draft" }], "Draft shift added"))
              }
            />
          </>
        )}
      </PageHeader>

      <StatGrid
        stats={[
          { label: "Shifts this week", value: shifts.length },
          {
            label: "Planned hours",
            value: shifts.reduce((sum, shift) => sum + shiftHours(shift), 0).toFixed(1),
            note: "Unpaid breaks removed",
          },
          { label: "Published", value: shifts.length - drafts.length },
          { label: "Drafts", value: drafts.length },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Week of {formatDate(week)}</CardTitle>
          <CardDescription>Times are UK time.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex gap-2">
            <Button size="icon" variant="outline" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" onClick={() => setWeek(startOfWeek(todayKey()))}>
              This week
            </Button>
            <Button size="icon" variant="outline" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}>
              <ChevronRight />
            </Button>
          </div>
          {current.length === 0 ? (
            <EmptyState title="Nobody to schedule" description="Add employees first, then plan their shifts." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  {days.map((day) => (
                    <TableHead key={day}>
                      {formatDate(day, { weekday: "short", day: "numeric", month: "short" })}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {current.map((person) => (
                  <TableRow key={person.id}>
                    <TableCell>
                      <TwoLine primary={`${person.first_name} ${person.last_name}`} secondary={person.job_title} />
                    </TableCell>
                    {days.map((day) => {
                      const dayShifts = shifts.filter(
                        (shift) => shift.employee_id === person.id && toDateKey(new Date(shift.starts_at)) === day,
                      );
                      return (
                        <TableCell key={day} className="align-top">
                          <div className="flex flex-col items-start gap-1">
                            {isOnLeave(data, person.id, day) && <StatusBadge status="on_leave" />}
                            {dayShifts.map((shift) => (
                              <StatusBadge
                                key={shift.id}
                                status={shift.status}
                                label={`${formatTime(shift.starts_at)}–${formatTime(shift.ends_at)}${shift.status === "draft" ? " draft" : ""}`}
                              />
                            ))}
                          </div>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
