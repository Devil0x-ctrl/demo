"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { cn } from "cn";
import { Download, Plus } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { formatMoneyWhole, todayKey } from "@/lib/hr/format";
import type { WorkRecord } from "@/lib/hr/types";
import {
  checksFor,
  findModule,
  findStatus,
  isClosed,
  kindLabel,
  moduleAccess,
  recordsFor,
  recordsIn,
  tableOf,
  workUrl,
} from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, StatGrid, TwoLine } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";
import { usePeople } from "../../_components/use-people";
import { WorkFormButton } from "./work-form";
import { formatAnswer, WorkStatusBadge } from "./work-parts";

export function ModuleView({ moduleId }: Readonly<{ moduleId: string }>) {
  const { data, can, ownEmployeeId } = useHr();
  const { canDownload, download } = useDownload();
  const { nameOf } = usePeople();
  const router = useRouter();
  const [filter, setFilter] = useState("open");
  const module = findModule(moduleId);

  const access = module && moduleAccess(module, can);

  if (!module || !access?.view) {
    return <EmptyState title="This page is private" description="Ask an administrator if you need access." />;
  }

  const today = todayKey();
  const rows = recordsFor(data, module);
  const open = rows.filter((record) => !isClosed(module, record));
  const records = recordsIn(data, module);
  // People without wider access can still add their own, once they are linked to an employee record.
  const canAdd = access.manage || (access.addOwn && ownEmployeeId !== null);
  const personName = (record: WorkRecord) => (record.employee_id ? nameOf(record.employee_id) : null);
  const section = { industry_records: "Your work", people_records: "People", finance_records: "Spending" }[
    tableOf(module)
  ];
  const parentModule = module.parent ? findModule(module.parent.module) : undefined;
  const parentName = (record: WorkRecord) => records.find((row) => row.id === record.parent_id)?.title ?? null;
  const problems = (record: WorkRecord) =>
    checksFor(module, record, data, today).filter((check) => ["urgent", "soon"].includes(check.level));
  const listed = module.fields.filter((field) => field.list);
  const total = module.total;
  const shown = rows.filter((record) => {
    if (filter === "all") return true;
    if (filter === "open") return !isClosed(module, record);
    if (filter === "attention") return problems(record).length > 0;
    return `kind-${record.data.kind}` === filter;
  });
  const needsParent = parentModule && module.parent?.required && !records.some((row) => row.module === parentModule.id);
  const usedKinds = module.kinds.filter((kind) => rows.some((record) => record.data.kind === kind.value));
  const filters = [
    { value: "open", label: "Open" },
    { value: "attention", label: "Needs attention" },
    ...(usedKinds.length > 1 ? usedKinds.map(({ value, label }) => ({ value: `kind-${value}`, label })) : []),
    { value: "all", label: "All" },
  ];

  const exportRows = () =>
    void download(`${module.id.replaceAll("_", "-")}-${today}.csv`, [
      [
        module.titleLabel,
        "Type",
        "Stage",
        ...(module.person ? [module.person.label] : []),
        ...(parentModule ? [module.parent?.label ?? ""] : []),
        ...module.fields.map((field) => field.label),
      ],
      ...rows.map((record) => [
        record.title,
        kindLabel(module, record),
        findStatus(module, record)?.label ?? record.status,
        ...(module.person ? [personName(record)] : []),
        ...(parentModule ? [parentName(record)] : []),
        ...module.fields.map((field) =>
          field.type === "record" && record.data[field.name]
            ? formatAnswer(field, record, records)
            : (record.data[field.name] ?? null),
        ),
      ]),
    ]);

  return (
    <>
      <PageHeader section={section} title={module.title} description={module.description}>
        {canDownload && rows.length > 0 && access.manage && (
          <Button variant="outline" onClick={exportRows}>
            <Download data-icon="inline-start" />
            Export
          </Button>
        )}
        {canAdd && !needsParent && (
          <WorkFormButton
            module={module}
            label={
              <>
                <Plus data-icon="inline-start" />
                New {module.one}
              </>
            }
            onSaved={(record) => router.push(workUrl(module.id, record.id))}
          />
        )}
      </PageHeader>

      {needsParent ? (
        <div className="flex flex-col items-center gap-4">
          <EmptyState
            title={`Start with a ${parentModule.one}`}
            description={`Every ${module.one} belongs to a ${parentModule.one}.`}
            icon={parentModule.icon}
          />
          <Link className={cn(buttonVariants())} href={workUrl(parentModule.id)}>
            Open {parentModule.title.toLowerCase()}
          </Link>
        </div>
      ) : (
        <>
          <StatGrid
            stats={[
              { label: "Open", value: open.length, note: `${rows.length} in total`, icon: module.icon },
              {
                label: "Need attention",
                value: rows.filter((record) => problems(record).length > 0).length,
                note: "Overdue, missing or due soon",
              },
              ...(total
                ? [
                    {
                      label: total.label,
                      value: formatMoneyWhole(open.reduce((sum, record) => sum + total.value(record.data), 0)),
                      note: "Open records only",
                    },
                  ]
                : []),
            ]}
          />
          <RecordTable
            title={`Your ${module.title.startsWith("HR") ? module.title : module.title.toLowerCase()}`}
            rows={shown}
            emptyTitle={rows.length === 0 ? `No ${module.title.toLowerCase()} yet` : "Nothing here"}
            emptyDescription={
              rows.length === 0
                ? canAdd
                  ? `Choose New ${module.one} to add the first one.`
                  : "They will show here when they are added."
                : "Try another filter above."
            }
            searchText={(record) =>
              [record.title, personName(record), parentName(record), kindLabel(module, record)].join(" ")
            }
            toolbar={
              <div className="flex flex-wrap gap-2">
                {filters.map(({ value, label }) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={filter === value ? "secondary" : "ghost"}
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            }
            columns={[
              {
                header: module.titleLabel,
                cell: (record) => (
                  <TwoLine
                    primary={
                      <Link className="hover:underline" href={workUrl(module.id, record.id)}>
                        {record.title}
                      </Link>
                    }
                    secondary={[personName(record), kindLabel(module, record), parentName(record)]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                ),
              },
              ...listed.map((field) => ({
                header: field.label.replace(/ (before VAT )?\(£\)$/, ""),
                cell: (record: WorkRecord) => formatAnswer(field, record, records),
              })),
              { header: "Stage", cell: (record) => <WorkStatusBadge module={module} record={record} /> },
              {
                header: "Next",
                cell: (record) => {
                  const [first, ...others] = problems(record);
                  if (!first) return "—";
                  return (
                    <div className="min-w-32 whitespace-normal">
                      <TwoLine
                        primary={
                          <span className={first.level === "urgent" ? "text-destructive" : undefined}>
                            {first.title}
                          </span>
                        }
                        secondary={others.length > 0 ? `and ${others.length} more` : undefined}
                      />
                    </div>
                  );
                },
              },
              {
                header: "Actions",
                align: "right",
                cell: (record) => (
                  <RowActions>
                    <Link
                      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                      href={workUrl(module.id, record.id)}
                    >
                      Open
                    </Link>
                  </RowActions>
                ),
              },
            ]}
          />
        </>
      )}
    </>
  );
}
