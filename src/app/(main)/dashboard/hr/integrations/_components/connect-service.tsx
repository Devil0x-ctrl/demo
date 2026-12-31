"use client";

import { type FormEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { ALERT_IDS, ALERTS } from "@/lib/hr/alerts";

import { ApiKeyInput } from "../../_components/api-key-field";
import { callApi } from "../../_components/call-api";
import { useHr } from "../../_components/hr-provider";

const GUIDES = {
  slack: {
    name: "Slack",
    label: "Webhook URL",
    steps: [
      "Open api.slack.com/apps and create an app in your workspace.",
      "Switch on Incoming Webhooks and add one to a channel.",
      "Copy the address and paste it here.",
    ],
  },
  teams: {
    name: "Microsoft Teams",
    label: "Workflow URL",
    steps: [
      "In Teams, open the channel's menu and choose Workflows.",
      "Pick the template that posts to a channel when a webhook request is received.",
      "Copy the address it gives you and paste it here.",
    ],
  },
  resend: {
    name: "your email",
    label: "Resend API key",
    steps: [
      "Create a free account at resend.com and add your website's domain.",
      "Copy the DNS records it shows to wherever you bought the domain, and wait for Verified.",
      "Create an API key with Sending access and paste it here.",
    ],
  },
  companies_house: {
    name: "Companies House",
    label: "API key",
    steps: [
      "Register free at developer.company-information.service.gov.uk.",
      "Create a live application, then a REST API key.",
      "Copy the key and paste it here.",
    ],
  },
} as const;

interface ConnectProps {
  kind: keyof typeof GUIDES;
  isConnected: boolean;
  onConnected: () => Promise<void>;
}

export function ConnectButton({ kind, isConnected, onConnected }: Readonly<ConnectProps>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState("");
  const [from, setFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { name, label, steps } = GUIDES[kind];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await callApi("/api/hr/integrations", "POST", {
      kind,
      secret: secret.trim(),
      ...(kind === "resend" ? { from: from.trim() } : {}),
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setSecret("");
    setOpen(false);
    toast.add({ type: "success", title: kind === "resend" ? "Your email is connected" : `${name} connected` });
    await onConnected();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setSecret("");
        setError(null);
      }}
    >
      <DialogTrigger render={<Button size="sm" variant={isConnected ? "outline" : "default"} />}>
        {isConnected ? "Replace" : "Connect"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect {name}</DialogTitle>
          <DialogDescription>
            {kind === "companies_house"
              ? "We test the key before saving it."
              : kind === "resend"
                ? "We send you a test email before saving it."
                : "We send a test message before saving it."}
          </DialogDescription>
        </DialogHeader>
        <form className="flex min-w-0 flex-col gap-4" onSubmit={(event) => void submit(event)}>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm break-words">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {kind === "resend" && (
            <Field>
              <FieldLabel htmlFor={`${id}-from`}>Send emails from</FieldLabel>
              <Input
                id={`${id}-from`}
                type="email"
                required
                maxLength={254}
                placeholder="accounts@yourcompany.co.uk"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <ApiKeyInput
              id={id}
              required
              minLength={10}
              maxLength={1500}
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Test and connect
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Which alerts a connected channel receives. */
export function AlertChoices({ kind }: Readonly<{ kind: "slack" | "teams" }>) {
  const id = useId();
  const { data, update } = useHr();
  const saved = data.integrations.find((row) => row.kind === kind);
  return (
    <>
      {ALERT_IDS.map((alert) => (
        <Field key={alert} orientation="horizontal">
          <Checkbox
            id={`${id}-${alert}`}
            disabled={!saved}
            checked={saved ? saved.settings[alert] !== "no" : false}
            onCheckedChange={(checked) =>
              saved &&
              void update("integrations", saved.id, {
                settings: { ...saved.settings, [alert]: checked ? "yes" : "no" },
              })
            }
          />
          <FieldLabel htmlFor={`${id}-${alert}`}>{ALERTS[alert].label}</FieldLabel>
        </Field>
      ))}
      <p className="text-muted-foreground">Alerts never include names, because a channel has many readers.</p>
    </>
  );
}
