"use client";

import Link from "next/link";

import { cn } from "cn";
import { ArrowRight, CircleCheck, Mail, Settings2 } from "lucide-react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WORK_AGENTS, type WorkAgentId } from "@/lib/hr/agents/agents";
import { ACTION_LABELS, type AgentAction, type AgentJob } from "@/lib/hr/agents/jobs";
import type { HrData } from "@/lib/hr/types";

import { EmailJobButton } from "../../_components/agents/email-job";
import { useAgents } from "../../_components/agents/use-agents";
import { useHr } from "../../_components/hr-provider";
import { NotReadyNotice } from "../../_components/not-ready-notice";
import { EmptyState, PageHeader, RecordTable, StatGrid } from "../../_components/page-kit";

type Agents = ReturnType<typeof useAgents>;

function JobRow({ job, canSend, agents }: Readonly<{ job: AgentJob; canSend: boolean; agents: Agents }>) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b py-4 first:pt-0 last:border-0 last:pb-0">
      <div className="min-w-48 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <Link className="underline-offset-4 hover:underline" href={job.href}>
            {job.title}
          </Link>
          {job.urgent && <Badge variant="destructive">Needs you</Badge>}
        </p>
        <p className="text-muted-foreground text-sm">{job.why}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {job.type === "email" ? (
          <>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Not now: ${job.title}`}
              onClick={() => void agents.note(job.agent, job.id, "later")}
            >
              Not now
            </Button>
            <EmailJobButton job={job} canSend={canSend} agents={agents} />
          </>
        ) : (
          <Link className={cn(buttonVariants({ size: "sm", variant: "outline" }))} href={job.href}>
            {job.button}
            <ArrowRight data-icon="inline-end" />
          </Link>
        )}
      </div>
    </li>
  );
}

function nameRecord(data: HrData, { agent, record_id: id }: AgentAction): string {
  if (agent === "invoices") {
    const invoice = data.invoices.find((row) => row.id === id);
    return invoice ? `${invoice.number}, ${invoice.buyer?.name ?? ""}` : "An invoice";
  }
  if (agent === "proposals") {
    const proposal = data.proposals.find((row) => row.id === id);
    return proposal ? `${proposal.number}, ${proposal.buyer?.name ?? ""}` : "A proposal";
  }
  if (agent === "rent") return data.industry_records.find((row) => row.id === id)?.title ?? "A tenancy";
  const person = data.employees.find((row) => row.id === id);
  return person ? `${person.first_name} ${person.last_name}` : "A member of staff";
}

const when = (moment: string) =>
  new Date(moment).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });

function modeLabel(agent: WorkAgentId, mode: "ask" | "auto", enabled: boolean) {
  if (!enabled) return "Off";
  return mode === "auto" && WORK_AGENTS[agent].canBeAutomatic ? "Sends by itself" : "Asks you first";
}

export function AgentsView({ hasBuiltInEmail }: Readonly<{ hasBuiltInEmail: boolean }>) {
  const { workspace, data, can } = useHr();
  const agents = useAgents();
  const { state, work, actions } = agents;
  const isLive = workspace.mode === "live";
  const canSend = hasBuiltInEmail || data.integrations.some((row) => row.kind === "resend");

  if (work.length === 0) {
    return (
      <EmptyState
        title="No agents for your login"
        description="Agents work on invoices, proposals and staff records. Ask an owner if you need access."
      />
    );
  }
  const jobs = work.flatMap((row) => row.jobs);
  const mine = new Set(work.map((row) => row.agent));
  const history = actions
    .filter((row) => mine.has(row.agent))
    .map((row) => ({ ...row, id: `${row.record_id}-${row.created_at}-${row.outcome}` }));

  return (
    <>
      <PageHeader
        section="AI helpers"
        title="AI agents"
        description="Each agent checks your records and gets the next job ready. You read it, change it if you like, and press send."
      >
        {can.connect && (
          <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/ai-settings">
            <Settings2 data-icon="inline-start" />
            Set up agents
          </Link>
        )}
      </PageHeader>
      {state === "missing" && <NotReadyNotice what="AI agents" />}
      {state === "error" && (
        <Alert variant="destructive">
          <AlertTitle>Your agents could not be loaded</AlertTitle>
          <AlertDescription>Check your connection and try again.</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={agents.refresh}>
              Try again
            </Button>
          </AlertAction>
        </Alert>
      )}
      {state === "loading" && <Skeleton className="h-64" />}
      {state === "ready" && (
        <>
          <StatGrid
            stats={[
              { label: "Ready for you", value: jobs.length },
              { label: "Need you today", value: jobs.filter((job) => job.urgent).length },
              { label: "Emails written", value: jobs.filter((job) => job.type === "email").length },
              { label: "Sent in 60 days", value: history.filter((row) => row.outcome === "sent").length },
            ]}
          />
          {isLive && !canSend && (
            <Alert>
              <Mail />
              <AlertTitle>Emails open in your own email app for now</AlertTitle>
              <AlertDescription>
                Connect your email and the agents can send from here, and by themselves if you allow it.
              </AlertDescription>
              {can.connect && (
                <AlertAction>
                  <Link
                    className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                    href="/dashboard/hr/integrations"
                  >
                    Connect email
                  </Link>
                </AlertAction>
              )}
            </Alert>
          )}
          {work.map(({ agent, rule, jobs: ready }) => (
            <Card key={agent}>
              <CardHeader>
                <CardTitle>{WORK_AGENTS[agent].title}</CardTitle>
                <CardDescription>{WORK_AGENTS[agent].description}</CardDescription>
                <CardAction>
                  <Badge variant={rule.enabled ? "secondary" : "outline"}>
                    {modeLabel(agent, rule.mode, rule.enabled)}
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardContent>
                {ready.length === 0 ? (
                  <p className="text-muted-foreground flex items-center gap-2 text-sm">
                    <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
                    {rule.enabled
                      ? "Nothing to do. It checks again each time you open the app."
                      : "An owner switched this agent off."}
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {ready.map((job) => (
                      <JobRow key={`${job.type}-${job.id}`} job={job} canSend={canSend} agents={agents} />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
          <RecordTable
            title="What the agents did"
            description="The last 60 days."
            rows={history}
            emptyTitle="Nothing yet"
            emptyDescription="Emails you send, open or put off are listed here."
            searchText={(row) => `${nameRecord(data, row)} ${WORK_AGENTS[row.agent].title}`}
            columns={[
              { header: "About", cell: (row) => nameRecord(data, row) },
              { header: "Agent", cell: (row) => WORK_AGENTS[row.agent].title },
              {
                header: "What happened",
                cell: (row) => (row.is_auto ? "Emailed by itself" : ACTION_LABELS[row.outcome]),
              },
              { header: "When", cell: (row) => when(row.created_at) },
            ]}
          />
        </>
      )}
    </>
  );
}
