"use client";

import { type FormEvent, useId, useState } from "react";

import Link from "next/link";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { type AgentRule, WORK_AGENT_IDS, WORK_AGENTS } from "@/lib/hr/agents/agents";
import { getPermissions, ROLE_LABELS } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";

import { useAgents } from "../../_components/agents/use-agents";
import { useHr } from "../../_components/hr-provider";
import { NotReadyNotice } from "../../_components/not-ready-notice";

const ROLES = Object.keys(ROLE_LABELS) as OrgRole[];

function RuleForm({ rule, onSave }: Readonly<{ rule: AgentRule; onSave: (rule: AgentRule) => Promise<boolean> }>) {
  const id = useId();
  const agent = WORK_AGENTS[rule.agent];
  const [enabled, setEnabled] = useState(rule.enabled);
  const [mode, setMode] = useState(rule.mode);
  const [first, setFirst] = useState(String(rule.first_days));
  const [repeat, setRepeat] = useState(String(rule.repeat_days));
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await onSave({ agent: rule.agent, enabled, mode, first_days: Number(first), repeat_days: Number(repeat) });
    setBusy(false);
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => void save(event)}>
      <Field orientation="horizontal">
        <FieldLabel htmlFor={`${id}-on`}>Switched on</FieldLabel>
        <Switch id={`${id}-on`} checked={enabled} onCheckedChange={setEnabled} />
      </Field>
      {agent.canBeAutomatic && (
        <Field>
          <FieldLabel htmlFor={`${id}-mode`}>When a reminder is ready</FieldLabel>
          <NativeSelect
            id={`${id}-mode`}
            value={mode}
            disabled={!enabled}
            onChange={(event) => setMode(event.target.value === "auto" ? "auto" : "ask")}
          >
            <NativeSelectOption value="ask">Ask a person first</NativeSelectOption>
            <NativeSelectOption value="auto">Send it by itself</NativeSelectOption>
          </NativeSelect>
          <FieldDescription>
            {mode === "auto"
              ? "It sends the standard words, up to 10 a day, when someone who manages these records next opens the app. Your email must be connected."
              : "Nothing is sent until someone reads it and presses send."}
          </FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor={`${id}-first`}>{agent.firstLabel}</FieldLabel>
        <Input
          id={`${id}-first`}
          type="number"
          required
          min={1}
          max={90}
          step={1}
          disabled={!enabled}
          value={first}
          onChange={(event) => setFirst(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-repeat`}>Days before reminding the same person again</FieldLabel>
        <Input
          id={`${id}-repeat`}
          type="number"
          required
          min={3}
          max={60}
          step={1}
          disabled={!enabled}
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
        />
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={busy}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

function RuleButton({ rule, onSave }: Readonly<{ rule: AgentRule; onSave: (rule: AgentRule) => Promise<boolean> }>) {
  const [open, setOpen] = useState(false);
  const { title, description } = WORK_AGENTS[rule.agent];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" aria-label={`Change the ${title}`} />}>
        Change
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <RuleForm
          rule={rule}
          onSave={async (next) => {
            const saved = await onSave(next);
            if (saved) {
              toast.add({ type: "success", title: `${title} saved` });
              setOpen(false);
            }
            return saved;
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** What each agent may do. Who can use it always follows their role, and cannot be widened here. */
export function AgentRules() {
  const { workspace, can } = useHr();
  const { state, ruleOf, saveRule } = useAgents();
  const agents = WORK_AGENT_IDS.filter((id) => {
    const { industry } = WORK_AGENTS[id];
    return !industry || industry === workspace.organisation.industry;
  });
  const rolesFor = (agent: (typeof agents)[number]) =>
    ROLES.filter((role) => getPermissions(role)[WORK_AGENTS[agent].needs]).map((role) => ROLE_LABELS[role]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI agents</CardTitle>
        <CardDescription>
          They get reminders and jobs ready with or without your own AI key. A key lets them rewrite the words.
        </CardDescription>
        {can.viewWork && (
          <CardAction>
            <Link className={cn(buttonVariants({ size: "sm", variant: "outline" }))} href="/dashboard/hr/ai-agents">
              See their work
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {state === "loading" && <Skeleton className="h-32" />}
        {state === "missing" && <NotReadyNotice what="AI agents" />}
        {state === "error" && <p className="text-sm">These could not be loaded. Reload the page to try again.</p>}
        {state === "ready" && (
          <ul className="flex flex-col divide-y">
            {agents.map((agent) => {
              const rule = ruleOf(agent);
              return (
                <li key={agent} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {WORK_AGENTS[agent].title}
                      <Badge variant={rule.enabled ? "secondary" : "outline"}>
                        {!rule.enabled ? "Off" : rule.mode === "auto" ? "Sends by itself" : "Asks first"}
                      </Badge>
                    </p>
                    <p className="text-muted-foreground text-sm">Used by: {rolesFor(agent).join(", ")}</p>
                  </div>
                  {can.admin && <RuleButton key={`${agent}-${JSON.stringify(rule)}`} rule={rule} onSave={saveRule} />}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
