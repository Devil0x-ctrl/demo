"use client";

import { type FormEvent, useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { allowedTopics, DEFAULT_DAILY_LIMIT, ROLE_TOPICS, TOPICS } from "@/lib/hr/ai/topics";
import { ROLE_LABELS } from "@/lib/hr/permissions";
import type { AiRoleRule, OrgRole } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";

const ROLES = Object.keys(ROLE_LABELS) as OrgRole[];

function RuleForm({ role, rule, onDone }: Readonly<{ role: OrgRole; rule?: AiRoleRule; onDone: () => void }>) {
  const id = useId();
  const { insert, update } = useHr();
  const [enabled, setEnabled] = useState(rule?.enabled ?? true);
  const [topics, setTopics] = useState<string[]>(allowedTopics(role, rule?.topics ?? null));
  const [limit, setLimit] = useState(String(rule?.daily_limit ?? DEFAULT_DAILY_LIMIT));
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const values = { enabled, topics, daily_limit: Number(limit) };
    const saved = rule
      ? await update("ai_role_rules", rule.id, values, "AI rule saved")
      : await insert("ai_role_rules", [{ role, ...values }], "AI rule saved");
    setBusy(false);
    if (saved) onDone();
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => void save(event)}>
      <Field orientation="horizontal">
        <FieldLabel htmlFor={`${id}-on`}>Can use AI</FieldLabel>
        <Switch id={`${id}-on`} checked={enabled} onCheckedChange={setEnabled} />
      </Field>
      {ROLE_TOPICS[role].length > 0 && (
        <fieldset className="flex flex-col gap-3" disabled={!enabled}>
          <legend className="mb-3 text-sm font-medium">Company records it may use</legend>
          {ROLE_TOPICS[role].map((topic) => (
            <Field key={topic} orientation="horizontal">
              <Checkbox
                id={`${id}-${topic}`}
                disabled={!enabled}
                checked={topics.includes(topic)}
                onCheckedChange={(checked) =>
                  setTopics(checked ? [...topics, topic] : topics.filter((other) => other !== topic))
                }
              />
              <FieldLabel htmlFor={`${id}-${topic}`}>{TOPICS[topic]}</FieldLabel>
            </Field>
          ))}
        </fieldset>
      )}
      <Field>
        <FieldLabel htmlFor={`${id}-limit`}>Questions each person can ask in 24 hours</FieldLabel>
        <Input
          id={`${id}-limit`}
          type="number"
          min={1}
          max={200}
          step={1}
          required
          value={limit}
          onChange={(event) => setLimit(event.target.value)}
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

function RuleButton({ role, rule }: Readonly<{ role: OrgRole; rule?: AiRoleRule }>) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button size="sm" variant="outline" aria-label={`Change AI rule for ${ROLE_LABELS[role]}`} />}
      >
        Change
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ROLE_LABELS[role]}</DialogTitle>
          <DialogDescription>You can take records away from this role. Nothing here gives it more.</DialogDescription>
        </DialogHeader>
        <RuleForm role={role} rule={rule} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function RoleRules() {
  const { data, can } = useHr();
  return (
    <Card>
      <CardHeader>
        <CardTitle>What each role can ask</CardTitle>
        <CardDescription>
          The AI only receives records its topics cover. Everyone can ask about their own details and your policies.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y">
          {ROLES.map((role) => {
            const rule = data.ai_role_rules.find((row) => row.role === role);
            const topics = allowedTopics(role, rule?.topics ?? null);
            return (
              <li key={role} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <p className="font-medium">{ROLE_LABELS[role]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {rule && !rule.enabled ? (
                      <Badge variant="destructive">AI is off</Badge>
                    ) : (
                      <>
                        <Badge variant="outline">Own details and policies</Badge>
                        {topics.map((topic) => (
                          <Badge key={topic} variant="secondary">
                            {TOPICS[topic]}
                          </Badge>
                        ))}
                      </>
                    )}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {rule?.daily_limit ?? DEFAULT_DAILY_LIMIT} questions per person in 24 hours
                  </p>
                </div>
                {role !== "owner" && can.admin && <RuleButton role={role} rule={rule} />}
              </li>
            );
          })}
        </ul>
        {!can.admin && (
          <p className="text-muted-foreground pt-3 text-sm">Only owners and administrators can change these rules.</p>
        )}
      </CardContent>
    </Card>
  );
}
