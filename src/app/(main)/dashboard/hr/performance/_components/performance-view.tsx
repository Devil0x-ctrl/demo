"use client";

import { Target } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { formatDate, titleCase, todayKey } from "@/lib/hr/format";
import type { GoalStatus } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";
import { useIdeas } from "../../_components/use-ideas";
import { usePeople } from "../../_components/use-people";

const STATUSES: GoalStatus[] = ["not_started", "in_progress", "completed", "cancelled"];

const toGoal = (values: FormValues) => ({
  employee_id: values.employee_id,
  title: values.title,
  due_on: values.due_on || null,
  status: values.status as GoalStatus,
  progress: values.status === "completed" ? 100 : Number(values.progress),
  notes: values.notes || null,
});

export function PerformanceView() {
  const { data, can, insert, update } = useHr();
  const ideas = useIdeas();
  const { options, nameOf } = usePeople();
  const today = todayKey();
  const isOpen = (status: GoalStatus) => status === "not_started" || status === "in_progress";
  const fields: FieldDefinition[] = [
    { name: "employee_id", label: "Employee", type: "select", required: true, options },
    { name: "due_on", label: "Due", type: "date" },
    { name: "title", label: "Goal", required: true, wide: true, suggestions: ideas.goals },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: STATUSES.map((value) => ({ value, label: titleCase(value) })),
    },
    { name: "progress", label: "Progress (%)", type: "number", min: 0, max: 100, step: 1, required: true },
    { name: "notes", label: "Notes", type: "textarea", placeholder: "The employee can read these notes." },
  ];

  return (
    <>
      <PageHeader
        section="People / Development"
        title="Performance & goals"
        description="Agree clear goals, follow progress and prepare for reviews."
      >
        {can.review && (
          <RecordDialog
            label={
              <>
                <Target data-icon="inline-start" />
                Add goal
              </>
            }
            title="Add goal"
            fields={fields}
            initial={{ status: "not_started", progress: 0 }}
            onSubmit={async (values) => Boolean(await insert("performance_goals", [toGoal(values)], "Goal added"))}
          />
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Open goals", value: data.performance_goals.filter((goal) => isOpen(goal.status)).length },
          {
            label: "Overdue",
            value: data.performance_goals.filter((goal) => isOpen(goal.status) && goal.due_on && goal.due_on < today)
              .length,
          },
          { label: "Completed", value: data.performance_goals.filter((goal) => goal.status === "completed").length },
        ]}
      />
      <RecordTable
        title="Goals"
        rows={data.performance_goals}
        emptyTitle="No goals yet"
        emptyDescription="Add a goal to start tracking progress."
        searchText={(row) => `${nameOf(row.employee_id)} ${row.title}`}
        columns={[
          { header: "Goal", cell: (row) => <TwoLine primary={row.title} secondary={nameOf(row.employee_id)} /> },
          { header: "Due", cell: (row) => formatDate(row.due_on) },
          {
            header: "Progress",
            cell: (row) => (
              <div className="flex min-w-32 items-center gap-2">
                <Progress value={row.progress} aria-label={`Progress on ${row.title}`} />
                <span className="tabular-nums">{row.progress}%</span>
              </div>
            ),
          },
          { header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              can.review && (
                <RowActions>
                  <RecordDialog
                    label="Update"
                    title="Update goal"
                    fields={fields}
                    initial={{ ...row }}
                    buttonProps={{ size: "sm", variant: "ghost" }}
                    onSubmit={async (values) =>
                      Boolean(await update("performance_goals", row.id, toGoal(values), "Goal updated"))
                    }
                  />
                </RowActions>
              ),
          },
        ]}
      />
    </>
  );
}
