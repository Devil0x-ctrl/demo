"use client";

import { ListChecks } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { addDays, formatDate, todayKey } from "@/lib/hr/format";
import { findIndustry } from "@/lib/hr/industries";
import type { OnboardingTask } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid } from "../../_components/page-kit";
import { RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

/** Days are counted from the start date or the last day. */
const TEMPLATES: Record<OnboardingTask["phase"], [title: string, days: number][]> = {
  onboarding: [
    ["Issue and sign employment contract", -7],
    ["Complete right-to-work check before the first day", -1],
    ["Set up payroll and pension information", -1],
    ["Set up email, equipment and system access", -1],
    ["Provide handbook and key policies", 0],
    ["Complete role-specific training", 14],
    ["Hold 30-day check-in", 30],
  ],
  offboarding: [
    ["Confirm last day in writing", -14],
    ["Plan handover of work", -7],
    ["Calculate final pay and unused holiday", -3],
    ["Hold exit conversation", -1],
    ["Collect equipment and remove system access", 0],
  ],
};

export function OnboardingView() {
  const { workspace, data, can, insert, update } = useHr();
  const starterTasks = findIndustry(workspace.organisation.industry)?.starterTasks ?? [];
  const { options, nameOf } = usePeople();
  const today = todayKey();
  const groups = new Map<string, OnboardingTask[]>();
  for (const task of data.onboarding_tasks) {
    const key = `${task.employee_id}|${task.phase}`;
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  const open = data.onboarding_tasks.filter((task) => !task.completed_at);

  return (
    <>
      <PageHeader
        section="People / Journeys"
        title="Onboarding & offboarding"
        description="Give every starter and leaver the same checklist, with due dates."
      >
        {can.review && (
          <>
            <RecordDialog
              label="Add task"
              title="Add a task"
              fields={[
                { name: "employee_id", label: "Employee", type: "select", required: true, options },
                {
                  name: "phase",
                  label: "Checklist",
                  type: "select",
                  required: true,
                  options: [
                    { value: "onboarding", label: "Onboarding" },
                    { value: "offboarding", label: "Offboarding" },
                  ],
                },
                { name: "title", label: "Task", required: true },
                { name: "due_on", label: "Due", type: "date" },
              ]}
              buttonProps={{ variant: "outline" }}
              onSubmit={async (values) =>
                Boolean(
                  await insert(
                    "onboarding_tasks",
                    [
                      {
                        employee_id: values.employee_id,
                        phase: values.phase as OnboardingTask["phase"],
                        title: values.title,
                        due_on: values.due_on || null,
                        completed_at: null,
                      },
                    ],
                    "Task added",
                  ),
                )
              }
            />
            <RecordDialog
              label={
                <>
                  <ListChecks data-icon="inline-start" />
                  Start checklist
                </>
              }
              title="Start a checklist"
              fields={[
                { name: "employee_id", label: "Employee", type: "select", required: true, options },
                {
                  name: "phase",
                  label: "Checklist",
                  type: "select",
                  required: true,
                  options: [
                    { value: "onboarding", label: "Onboarding" },
                    { value: "offboarding", label: "Offboarding" },
                  ],
                },
                { name: "date", label: "First or last day", type: "date", required: true },
              ]}
              initial={{ date: today }}
              validate={(values) =>
                groups.has(`${values.employee_id}|${values.phase}`) ? "This person already has that checklist." : null
              }
              onSubmit={async (values) =>
                Boolean(
                  await insert(
                    "onboarding_tasks",
                    [
                      ...TEMPLATES[values.phase as OnboardingTask["phase"]],
                      ...(values.phase === "onboarding" ? starterTasks : []),
                    ].map(([title, days]) => ({
                      employee_id: values.employee_id,
                      phase: values.phase as OnboardingTask["phase"],
                      title,
                      due_on: addDays(values.date, days),
                      completed_at: null,
                    })),
                    "Checklist started",
                  ),
                )
              }
            />
          </>
        )}
      </PageHeader>
      <StatGrid
        stats={[
          {
            label: "Active checklists",
            value: [...groups.values()].filter((g) => g.some((t) => !t.completed_at)).length,
          },
          { label: "Open tasks", value: open.length },
          { label: "Overdue", value: open.filter((task) => task.due_on && task.due_on < today).length },
        ]}
      />
      {groups.size === 0 && (
        <EmptyState
          title="No checklists yet"
          description="Start one when somebody joins or leaves."
          icon={ListChecks}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {[...groups].map(([key, tasks]) => {
          const done = tasks.filter((task) => task.completed_at).length;
          return (
            <Card key={key}>
              <CardHeader>
                <CardTitle>{nameOf(tasks[0].employee_id)}</CardTitle>
                <CardDescription>
                  {tasks[0].phase === "onboarding" ? "Onboarding" : "Offboarding"} · {done} of {tasks.length} done
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Progress value={(done / tasks.length) * 100} aria-label="Checklist progress" />
                {[...tasks]
                  .sort((a, b) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"))
                  .map((task) => (
                    <Field key={task.id} orientation="horizontal">
                      <Checkbox
                        id={`task-${task.id}`}
                        checked={Boolean(task.completed_at)}
                        disabled={!can.review}
                        onCheckedChange={(checked) =>
                          void update("onboarding_tasks", task.id, {
                            completed_at: checked ? new Date().toISOString() : null,
                          })
                        }
                      />
                      <FieldContent>
                        <FieldLabel htmlFor={`task-${task.id}`}>{task.title}</FieldLabel>
                        <FieldDescription>
                          {task.completed_at
                            ? "Done"
                            : task.due_on
                              ? `${task.due_on < today ? "Overdue, was due" : "Due"} ${formatDate(task.due_on)}`
                              : "No due date"}
                        </FieldDescription>
                      </FieldContent>
                    </Field>
                  ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
