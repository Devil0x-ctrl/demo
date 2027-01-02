"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { cn } from "cn";
import { ArrowRight, CircleCheck, FileText, Pencil, Plus, ReceiptText } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { formatMoney, todayKey } from "@/lib/hr/format";
import { describeProposalStatus } from "@/lib/hr/proposal";
import { suggestTemplate } from "@/lib/hr/proposal-templates";
import { startGaps } from "@/lib/hr/readiness";
import {
  ALL_MODULES,
  checksFor,
  findModule,
  kindLabel,
  moduleAccess,
  modulesFor,
  recordsIn,
  statusesFor,
  tableOf,
  workUrl,
} from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatusBadge } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";
import { LettingsPanel, LettingsWide } from "./lettings/lettings-panel";
import { StartGate } from "./start-gate";
import { WorkFormButton } from "./work-form";
import { CheckItem, formatAnswer, WorkStatusBadge } from "./work-parts";

const LEVELS = { urgent: 0, soon: 1, info: 2, ok: 3 };

export function RecordView({ moduleId, id }: Readonly<{ moduleId: string; id: string }>) {
  const { data, can, workspace, ownEmployeeId, update, remove } = useHr();
  const { nameOf } = usePeople();
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const module = findModule(moduleId);
  const access = module && moduleAccess(module, can);
  const records = module ? recordsIn(data, module) : [];
  const record = records.find((row) => row.id === id && row.module === moduleId);

  if (!module || !access?.view) {
    return <EmptyState title="This page is private" description="Ask an administrator if you need access." />;
  }
  if (!record) {
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Not found" description="It may have been deleted." icon={module.icon} />
        <Link className={cn(buttonVariants({ variant: "outline" }))} href={workUrl(module.id)}>
          Back to {module.title.toLowerCase()}
        </Link>
      </div>
    );
  }

  const industry = workspace.organisation.industry;
  const checks = checksFor(module, record, data).sort((a, b) => LEVELS[a.level] - LEVELS[b.level]);
  const canManage = access.manage;
  const isOwn = ownEmployeeId !== null && record.employee_id === ownEmployeeId;
  const canEdit =
    canManage ||
    Boolean(isOwn && module.selfService?.canEdit && (module.id !== "skills" || record.status === "claimed"));
  const statuses = statusesFor(module, record.data);
  const position = statuses.findIndex((status) => status.value === record.status);
  const next = statuses[position + 1];
  const canStep =
    (canManage || (canEdit && module.id === "development")) &&
    next &&
    next.tone !== "bad" &&
    !statuses[position]?.closed;
  const parent = records.find((row) => row.id === record.parent_id);
  const parentModule = parent ? findModule(parent.module) : undefined;
  const customer = data.customers.find((row) => row.id === (record.customer_id ?? parent?.customer_id));
  const children = [...new Set([...modulesFor(industry), ...ALL_MODULES])]
    .filter((child) => child.parent?.module === module.id && !child.hidden)
    .map((child) => ({
      child,
      rows: records.filter((row) => row.parent_id === record.id && row.module === child.id),
    }));
  const proposals = data.proposals.filter((proposal) => proposal.record_id === record.id);
  const template = suggestTemplate(industry, module.id, record.data);
  const charge = module.charge?.(record);
  const hasLinks = proposals.length > 0 || children.some(({ rows }) => rows.length > 0);
  const asked = module.fields.filter((field) => field.when?.(record.data) ?? true);
  const answers = asked.filter((field) => (record.data[field.name] ?? "") !== "");
  const unanswered = asked.length - answers.length;

  const moveTo = (status: string, label: string) => {
    if (module.id === "contractors" && status === "working") {
      if (startGaps(record, industry).length > 0) {
        setIsStarting(true);
        return;
      }
      // They are cleared now, so a reason from an earlier start no longer applies.
      const { start_reason: _reason, start_reason_by: _by, start_reason_on: _on, ...clean } = record.data;
      void update("people_records", record.id, { status, data: clean }, `Moved to ${label.toLowerCase()}`);
      return;
    }
    void update(tableOf(module), record.id, { status }, `Moved to ${label.toLowerCase()}`);
  };
  const startAnyway = async (reason: string) => {
    const note = { start_reason: reason, start_reason_by: workspace.user.name, start_reason_on: todayKey() };
    const details = { status: "working", data: { ...record.data, ...note } };
    return Boolean(await update("people_records", record.id, details, "Started, and your reason is saved"));
  };

  return (
    <>
      <PageHeader
        section={module.title}
        title={record.title}
        description={[
          record.employee_id ? nameOf(record.employee_id) : null,
          kindLabel(module, record),
          parent?.title,
          customer?.name,
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        <Link className={cn(buttonVariants({ variant: "ghost" }))} href={workUrl(module.id)}>
          All {module.title.toLowerCase()}
        </Link>
        {canEdit && (
          <WorkFormButton
            module={module}
            record={record}
            buttonProps={{ variant: "outline" }}
            label={
              <>
                <Pencil data-icon="inline-start" />
                Edit
              </>
            }
          />
        )}
        {canManage && template && (
          <Link
            className={cn(buttonVariants({ variant: "outline" }))}
            href={`/dashboard/hr/proposals/new?template=${template.id}&record=${record.id}`}
          >
            <FileText data-icon="inline-start" />
            Write proposal
          </Link>
        )}
        {can.finance && charge && (
          <Link
            className={cn(buttonVariants({ variant: "outline" }))}
            href={`/dashboard/hr/invoices/new?record=${record.id}`}
          >
            <ReceiptText data-icon="inline-start" />
            Invoice it
          </Link>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Where is it up to?</CardTitle>
          <CardDescription>
            <WorkStatusBadge module={module} record={record} />
          </CardDescription>
          {canStep && (
            <CardAction>
              <Button onClick={() => moveTo(next.value, next.label)}>
                Next: {next.label}
                <ArrowRight data-icon="inline-end" />
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {statuses.map((status, index) => (
              <Button
                key={status.value}
                size="sm"
                variant={status.value === record.status ? "secondary" : "ghost"}
                aria-pressed={status.value === record.status}
                disabled={!canManage && !(canEdit && module.id === "development")}
                onClick={() => status.value !== record.status && moveTo(status.value, status.label)}
              >
                {index < position && status.tone !== "bad" && <CircleCheck data-icon="inline-start" />}
                {status.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {isStarting && (
        <StartGate
          name={record.title}
          gaps={startGaps(record, industry)}
          onClose={() => setIsStarting(false)}
          onStart={startAnyway}
        />
      )}

      <LettingsWide record={record} />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Details</CardTitle>
            {unanswered > 0 && (
              <CardDescription>
                {unanswered} optional {unanswered === 1 ? "question" : "questions"} left blank. Choose Edit to add more.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              {module.customerLabel && (
                <div className="min-w-0">
                  <dt className="text-muted-foreground text-sm">{module.customerLabel}</dt>
                  <dd className="break-words">{customer?.name ?? "Not linked yet"}</dd>
                </div>
              )}
              {parent && parentModule && (
                <div className="min-w-0">
                  <dt className="text-muted-foreground text-sm">{module.parent?.label}</dt>
                  <dd className="break-words">
                    <Link className="underline underline-offset-4" href={workUrl(parentModule.id, parent.id)}>
                      {parent.title}
                    </Link>
                  </dd>
                </div>
              )}
              {answers.map((field) => (
                <div key={field.name} className={field.type === "textarea" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
                  <dt className="text-muted-foreground text-sm">{field.label}</dt>
                  <dd className="break-words whitespace-pre-line">{formatAnswer(field, record, records)}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          <LettingsPanel record={record} canManage={canManage} />
          {module.checks && (
            <Card>
              <CardHeader>
                <CardTitle>What needs doing</CardTitle>
                <CardDescription>
                  Worked out from the answers you gave. It is a guide, not legal advice.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {checks.length === 0 ? (
                  <EmptyState title="All clear" description="Nothing needs doing right now." icon={CircleCheck} />
                ) : (
                  <ItemGroup>
                    {checks.map((check) => (
                      <CheckItem key={check.title} check={check} />
                    ))}
                  </ItemGroup>
                )}
              </CardContent>
            </Card>
          )}

          {proposals.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Proposals</CardTitle>
              </CardHeader>
              <CardContent>
                <ItemGroup>
                  {proposals.map((proposal) => (
                    <Item key={proposal.id} size="sm" variant="outline">
                      <ItemContent>
                        <ItemTitle>{proposal.title}</ItemTitle>
                        <ItemDescription>
                          {proposal.number ?? "Draft"} · {formatMoney(Number(proposal.total))}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <StatusBadge {...describeProposalStatus(proposal)} />
                        <Link
                          className={cn(buttonVariants({ size: "sm", variant: "ghost" }))}
                          href={`/dashboard/hr/proposals/${proposal.id}`}
                        >
                          Open
                        </Link>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            </Card>
          )}

          {children.map(({ child, rows }) => (
            <Card key={child.id}>
              <CardHeader>
                <CardTitle>{child.title}</CardTitle>
                {canManage && (
                  <CardAction>
                    <WorkFormButton
                      module={child}
                      parentId={record.id}
                      buttonProps={{ size: "sm", variant: "outline" }}
                      label={
                        <>
                          <Plus data-icon="inline-start" />
                          Add
                        </>
                      }
                    />
                  </CardAction>
                )}
              </CardHeader>
              <CardContent>
                {rows.length === 0 ? (
                  <p className="text-muted-foreground text-sm">None yet.</p>
                ) : (
                  <ItemGroup>
                    {rows.map((row) => (
                      <Item key={row.id} size="sm" variant="outline">
                        <ItemContent>
                          <ItemTitle>{row.title}</ItemTitle>
                          <ItemDescription>{kindLabel(child, row)}</ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <WorkStatusBadge module={child} record={row} />
                          <Link
                            className={cn(buttonVariants({ size: "sm", variant: "ghost" }))}
                            href={workUrl(child.id, row.id)}
                          >
                            Open
                          </Link>
                        </ItemActions>
                      </Item>
                    ))}
                  </ItemGroup>
                )}
              </CardContent>
            </Card>
          ))}

          {canManage && !hasLinks && (
            <div className="self-end">
              <ConfirmButton
                label={`Delete ${module.one}`}
                title={`Delete ${record.title}?`}
                description="This cannot be undone."
                confirmLabel="Delete"
                onConfirm={async () => {
                  if (await remove(tableOf(module), record.id, "Deleted")) router.replace(workUrl(module.id));
                }}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
