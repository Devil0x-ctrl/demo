"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { cn } from "cn";
import { Download, Plus } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { downloadCsv, formatMoneyWhole, todayKey } from "@/lib/hr/format";
import type { IndustryRecord } from "@/lib/hr/types";
import { checksFor, findModule, findStatus, isClosed, kindLabel, workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, StatGrid, TwoLine } from "../../_components/page-kit";
import { WorkFormButton } from "./work-form";
import { formatAnswer, WorkStatusBadge } from "./work-parts";

export function ModuleView({ moduleId }: Readonly<{ moduleId: string }>) {
  const { data, can } = useHr();
  const router = useRouter();
  const [filter, setFilter] = useState("open");
  const module = findModule(moduleId);

  if (!module || !can.viewWork) {
    return <EmptyState title="This page is private" description="Ask an administrator if you need access." />;
  }

  const today = todayKey();
  const rows = data.industry_records.filter((record) => record.module === module.id);
  const open = rows.filter((record) => !isClosed(module, record));
  const parentModule = module.parent ? findModule(module.parent.module) : undefined;
  const parentName = (record: IndustryRecord) =>
    data.industry_records.find((row) => row.id === record.parent_id)?.title ?? null;
  const problems = (record: IndustryRecord) =>
    checksFor(module, record, data.industry_records, today).filter((check) => ["urgent", "soon"].includes(check.level));
  const listed = module.fields.filter((field) => field.list);
  const total = module.total;
  const shown = rows.filter((record) => {
    if (filter === "all") return true;
    if (filter === "open") return !isClosed(module, record);
    if (filter === "attention") return problems(record).length > 0;
    return `kind-${record.data.kind}` === filter;
  });
  const needsParent =
    parentModule && module.parent?.required && !data.industry_records.some((row) => row.module === parentModule.id);
  const usedKinds = module.kinds.filter((kind) => rows.some((record) => record.data.kind === kind.value));
  const filters = [
    { value: "open", label: "Open" },
    { value: "attention", label: "Needs attention" },
    ...(usedKinds.length > 1 ? usedKinds.map(({ value, label }) => ({ value: `kind-${value}`, label })) : []),
    { value: "all", label: "All" },
  ];

  const exportRows = () =>
    downloadCsv(`${module.id.replaceAll("_", "-")}-${today}.csv`, [
      [
        module.titleLabel,
        "Type",
        "Stage",
        ...(parentModule ? [module.parent?.label ?? ""] : []),
        ...module.fields.map((field) => field.label),
      ],
      ...rows.map((record) => [
        record.title,
        kindLabel(module, record),
        findStatus(module, record)?.label ?? record.status,
        ...(parentModule ? [parentName(record)] : []),
        ...module.fields.map((field) => record.data[field.name] ?? null),
      ]),
    ]);

  return (
    <>
      <PageHeader section="Your work" title={module.title} description={module.description}>
        {rows.length > 0 && (
          <Button variant="outline" onClick={exportRows}>
            <Download data-icon="inline-start" />
            Export
          </Button>
        )}
        {can.manageWork && !needsParent && (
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
            title={`Your ${module.title.toLowerCase()}`}
            rows={shown}
            emptyTitle={rows.length === 0 ? `No ${module.title.toLowerCase()} yet` : "Nothing here"}
            emptyDescription={
              rows.length === 0 ? `Choose New ${module.one} to add the first one.` : "Try another filter above."
            }
            searchText={(record) => `${record.title} ${parentName(record) ?? ""} ${kindLabel(module, record)}`}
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
                    secondary={[kindLabel(module, record), parentName(record)].filter(Boolean).join(" · ")}
                  />
                ),
              },
              ...listed.map((field) => ({
                header: field.label.replace(/ (before VAT )?\(£\)$/, ""),
                cell: (record: IndustryRecord) => formatAnswer(field, record),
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
