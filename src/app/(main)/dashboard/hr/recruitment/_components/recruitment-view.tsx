"use client";

import { ArrowRight, UserPlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { titleCase, todayKey } from "@/lib/hr/format";
import { fullName } from "@/lib/hr/metrics";
import type { Candidate } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid } from "../../_components/page-kit";
import { ConfirmButton, type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";
import { useIdeas } from "../../_components/use-ideas";
import { usePeople } from "../../_components/use-people";

const STAGES = ["applied", "screening", "interview", "offer"];

const candidateFields = (jobTitles: string[]): FieldDefinition[] => [
  { name: "first_name", label: "First name", required: true },
  { name: "last_name", label: "Last name", required: true },
  { name: "role_title", label: "Role applied for", required: true, suggestions: jobTitles },
  { name: "source", label: "Source", placeholder: "e.g. Indeed, referral" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "notes", label: "Notes", type: "textarea", placeholder: "Keep to evidence about the role." },
];

const toCandidate = (values: FormValues) => ({
  first_name: values.first_name,
  last_name: values.last_name,
  role_title: values.role_title,
  source: values.source || null,
  email: values.email || null,
  phone: values.phone || null,
  notes: values.notes || null,
});

export function RecruitmentView() {
  const { data, can, insert, update } = useHr();
  const ideas = useIdeas();
  const { options } = usePeople();
  const fields = candidateFields(ideas.jobTitles);
  if (!can.manageHr) {
    return <EmptyState title="Recruitment is private" description="Only HR can see candidates." />;
  }

  const active = data.candidates.filter((candidate) => STAGES.includes(candidate.stage));
  const count = (stage: string) => data.candidates.filter((candidate) => candidate.stage === stage).length;
  const nextNumber =
    Math.max(0, ...data.employees.map((row) => Number(/\d+$/.exec(row.employee_number)?.[0] ?? 0))) + 1;

  const hire = async (candidate: Candidate, values: FormValues) => {
    const created = await insert(
      "employees",
      [
        {
          linked_user_id: null,
          employee_number: values.employee_number,
          first_name: candidate.first_name,
          last_name: candidate.last_name,
          work_email: null,
          phone: null,
          start_date: values.start_date,
          end_date: null,
          department: values.department || null,
          job_title: values.job_title,
          location: null,
          employment_status: "probation",
          manager_employee_id: values.manager_employee_id || null,
        },
      ],
      `${fullName(candidate)} added to employees`,
    );
    if (!created) return false;
    await update("candidates", candidate.id, { stage: "hired" });
    return true;
  };

  return (
    <>
      <PageHeader
        section="People & compliance / Hiring"
        title="Recruitment"
        description="Move candidates through each stage and turn a hire into an employee record."
      >
        <RecordDialog
          label={
            <>
              <UserPlus data-icon="inline-start" />
              Add candidate
            </>
          }
          title="Add candidate"
          fields={fields}
          onSubmit={async (values) =>
            Boolean(await insert("candidates", [{ ...toCandidate(values), stage: "applied" }], "Candidate added"))
          }
        />
      </PageHeader>
      <StatGrid
        stats={[
          { label: "In progress", value: active.length },
          { label: "Offers out", value: count("offer") },
          { label: "Hired", value: count("hired") },
          { label: "Not progressed", value: count("rejected") },
        ]}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STAGES.map((stage, index) => {
          const candidates = active.filter((candidate) => candidate.stage === stage);
          const nextStage = STAGES[index + 1];
          return (
            <section key={stage} className="flex flex-col gap-3">
              <h2 className="flex items-center justify-between text-sm font-medium">
                {titleCase(stage)}
                <Badge variant="outline">{candidates.length}</Badge>
              </h2>
              {candidates.length === 0 && <p className="text-muted-foreground text-sm">No candidates</p>}
              {candidates.map((candidate) => (
                <Card key={candidate.id} size="sm">
                  <CardHeader>
                    <CardTitle>{fullName(candidate)}</CardTitle>
                    <CardDescription>{candidate.role_title}</CardDescription>
                  </CardHeader>
                  <CardContent className="text-muted-foreground text-xs">
                    {candidate.source ? `From ${candidate.source}` : "Source not recorded"}
                  </CardContent>
                  <CardFooter className="flex-wrap gap-1">
                    {nextStage ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void update("candidates", candidate.id, { stage: nextStage })}
                      >
                        {titleCase(nextStage)}
                        <ArrowRight data-icon="inline-end" />
                      </Button>
                    ) : (
                      <RecordDialog
                        label="Hire"
                        title={`Hire ${fullName(candidate)}`}
                        description="Creates their employee record on probation."
                        fields={[
                          { name: "job_title", label: "Job title", required: true, suggestions: ideas.jobTitles },
                          { name: "department", label: "Department", suggestions: ideas.departments },
                          {
                            name: "manager_employee_id",
                            label: "Line manager",
                            type: "select",
                            options,
                            help: "They approve leave and hours for this person.",
                          },
                          { name: "employee_number", label: "Employee number", required: true },
                          { name: "start_date", label: "Start date", type: "date", required: true },
                        ]}
                        initial={{
                          job_title: candidate.role_title,
                          employee_number: `EMP-${String(nextNumber).padStart(3, "0")}`,
                          start_date: todayKey(),
                        }}
                        submitLabel="Create employee"
                        buttonProps={{ size: "sm" }}
                        onSubmit={(values) => hire(candidate, values)}
                      />
                    )}
                    <RecordDialog
                      label="Edit"
                      title={`Edit ${fullName(candidate)}`}
                      fields={fields}
                      initial={{ ...candidate }}
                      buttonProps={{ size: "sm", variant: "ghost" }}
                      onSubmit={async (values) =>
                        Boolean(await update("candidates", candidate.id, toCandidate(values), "Candidate updated"))
                      }
                    />
                    <ConfirmButton
                      label="Decline"
                      title={`Decline ${fullName(candidate)}?`}
                      description="They leave the board. No message is sent, so let them know yourself."
                      confirmLabel="Decline candidate"
                      onConfirm={() => update("candidates", candidate.id, { stage: "rejected" }, "Candidate declined")}
                    />
                  </CardFooter>
                </Card>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
