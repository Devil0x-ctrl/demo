"use client";

import { Download, Pencil, UserPlus, Users, UserX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDate, titleCase, todayKey } from "@/lib/hr/format";
import { fullName, isCurrentEmployee, isOnLeave } from "@/lib/hr/metrics";
import type { Employee, EmploymentStatus, NewRow } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, RecordTable, RowActions, StatGrid, StatusBadge, TwoLine } from "../../_components/page-kit";
import { ConfirmButton, type FieldDefinition, type FormValues, RecordDialog } from "../../_components/record-dialog";
import { useDownload } from "../../_components/use-download";
import { useIdeas } from "../../_components/use-ideas";
import { usePeople } from "../../_components/use-people";
import { StaffImportButton } from "./staff-import";

const STATUSES: EmploymentStatus[] = ["active", "probation", "notice_period", "leave_of_absence"];

function toEmployee(values: FormValues, asksForCard: boolean): Omit<NewRow<"employees">, "linked_user_id"> {
  return {
    first_name: values.first_name,
    last_name: values.last_name,
    employee_number: values.employee_number,
    job_title: values.job_title,
    department: values.department || null,
    location: values.location || null,
    work_email: values.work_email || null,
    phone: values.phone || null,
    start_date: values.start_date,
    end_date: values.end_date || null,
    employment_status: values.employment_status as EmploymentStatus,
    manager_employee_id: values.manager_employee_id || null,
    ...(asksForCard && {
      card_needed: (values.card_needed || null) as Employee["card_needed"],
      card_expires: values.card_needed === "yes" ? values.card_expires || null : null,
    }),
  };
}

export function EmployeesView() {
  const { workspace, data, can, insert, update } = useHr();
  // Every building firm is asked, so nobody reaches a site without an answer.
  const asksForCard = workspace.organisation.industry === "construction";
  const ideas = useIdeas();
  const { options, nameOf } = usePeople();
  const { canDownload, download } = useDownload();
  const today = todayKey();
  const current = data.employees.filter((employee) => isCurrentEmployee(employee));
  const rows = [...data.employees].sort(
    (a, b) => Number(isCurrentEmployee(b)) - Number(isCurrentEmployee(a)) || fullName(a).localeCompare(fullName(b)),
  );

  const fields = (employee?: Employee): FieldDefinition[] => [
    { name: "first_name", label: "First name", required: true },
    { name: "last_name", label: "Last name", required: true },
    { name: "employee_number", label: "Employee number", required: true },
    { name: "job_title", label: "Job title", required: true, suggestions: ideas.jobTitles },
    { name: "department", label: "Department", suggestions: ideas.departments },
    { name: "location", label: "Location", suggestions: ideas.places },
    { name: "work_email", label: "Work email", type: "email" },
    { name: "phone", label: "Work phone", type: "tel" },
    { name: "start_date", label: "Start date", type: "date", required: true },
    { name: "end_date", label: "End date", type: "date", help: "Leave empty for permanent staff." },
    {
      name: "employment_status",
      label: "Status",
      type: "select",
      required: true,
      options: [...STATUSES, ...(employee?.employment_status === "terminated" ? ["terminated"] : [])].map((status) => ({
        value: status,
        label: status === "terminated" ? "Left" : titleCase(status),
      })),
    },
    {
      name: "manager_employee_id",
      label: "Line manager",
      type: "select",
      options: options.filter((option) => option.value !== employee?.id),
    },
    ...(asksForCard
      ? [
          {
            name: "card_needed",
            label: "Do they need a skills card, such as CSCS?",
            type: "select" as const,
            required: true,
            options: [
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ],
            help: "Most building sites ask for one. Office staff usually do not need it.",
          },
          {
            name: "card_expires",
            label: "Skills card runs out",
            type: "date" as const,
            showWhen: (values: FormValues) => values.card_needed === "yes",
            help: "Leave empty if you have not seen the card. They will show as not fully cleared.",
          },
        ]
      : []),
  ];

  const validate = (values: FormValues) => {
    if (values.end_date && values.end_date < values.start_date) return "The end date is before the start date.";
    return null;
  };
  const highestNumber = Math.max(0, ...data.employees.map((row) => Number(/\d+$/.exec(row.employee_number)?.[0] ?? 0)));

  return (
    <>
      <PageHeader
        section="People / Directory"
        title="Employees"
        description="Keep every employee record in one place. The rest of the workspace reads from here."
      >
        {canDownload && (
          <Button
            variant="outline"
            onClick={() =>
              void download(`employees-${today}.csv`, [
                [
                  "Number",
                  "First name",
                  "Last name",
                  "Job title",
                  "Department",
                  "Work email",
                  "Start date",
                  "End date",
                ],
                ...rows.map((row) => [
                  row.employee_number,
                  row.first_name,
                  row.last_name,
                  row.job_title,
                  row.department,
                  row.work_email,
                  row.start_date,
                  row.end_date,
                ]),
              ])
            }
          >
            <Download data-icon="inline-start" />
            Export
          </Button>
        )}
        {can.manageHr && <StaffImportButton />}
        {can.manageHr && (
          <RecordDialog
            label={
              <>
                <UserPlus data-icon="inline-start" />
                Add employee
              </>
            }
            title="Add employee"
            fields={fields()}
            initial={{
              employee_number: `EMP-${String(highestNumber + 1).padStart(3, "0")}`,
              start_date: today,
              employment_status: "probation",
            }}
            validate={validate}
            onSubmit={async (values) =>
              Boolean(
                await insert(
                  "employees",
                  [{ ...toEmployee(values, asksForCard), linked_user_id: null }],
                  "Employee added",
                ),
              )
            }
          />
        )}
      </PageHeader>

      <StatGrid
        stats={[
          { label: "Current employees", value: current.length, icon: Users },
          { label: "On leave today", value: current.filter((row) => isOnLeave(data, row.id, today)).length },
          { label: "On probation", value: current.filter((row) => row.employment_status === "probation").length },
          { label: "Departments", value: new Set(current.map((row) => row.department).filter(Boolean)).size },
        ]}
      />

      <RecordTable
        title="Employee directory"
        rows={rows}
        emptyTitle="No employees yet"
        emptyDescription="Add your first employee to start using leave, rotas and payroll."
        searchText={(row) => [fullName(row), row.job_title, row.department, row.work_email].join(" ")}
        columns={[
          {
            header: "Employee",
            cell: (row) => <TwoLine primary={fullName(row)} secondary={`${row.employee_number} · ${row.job_title}`} />,
          },
          { header: "Department", cell: (row) => row.department ?? "—" },
          { header: "Manager", cell: (row) => (row.manager_employee_id ? nameOf(row.manager_employee_id) : "—") },
          { header: "Started", cell: (row) => formatDate(row.start_date) },
          {
            header: "Status",
            cell: (row) => {
              if (!isCurrentEmployee(row) && row.start_date <= today) {
                return <StatusBadge status="terminated" label={`Left ${formatDate(row.end_date)}`} />;
              }
              if (isOnLeave(data, row.id, today)) return <StatusBadge status="on_leave" />;
              return <StatusBadge status={row.employment_status} />;
            },
          },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              can.manageHr && (
                <RowActions>
                  <RecordDialog
                    label={
                      <>
                        <Pencil data-icon="inline-start" />
                        Edit
                      </>
                    }
                    title={`Edit ${fullName(row)}`}
                    fields={fields(row)}
                    initial={{ ...row }}
                    validate={validate}
                    buttonProps={{ size: "sm", variant: "ghost" }}
                    onSubmit={async (values) =>
                      Boolean(await update("employees", row.id, toEmployee(values, asksForCard), "Employee updated"))
                    }
                  />
                  {isCurrentEmployee(row) && (
                    <ConfirmButton
                      label={
                        <>
                          <UserX data-icon="inline-start" />
                          End employment
                        </>
                      }
                      title={`End ${fullName(row)}'s employment?`}
                      description="Today becomes their last day, and their login stops working tomorrow. Their records are kept, and you can edit the date later."
                      confirmLabel="End employment"
                      onConfirm={() =>
                        update(
                          "employees",
                          row.id,
                          { employment_status: "terminated", end_date: today },
                          "Employment ended",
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
