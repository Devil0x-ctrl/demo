"use client";

import { type FormEvent, useCallback, useEffect, useId, useState } from "react";

import { CircleCheck, ExternalLink, ShieldAlert } from "lucide-react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { AI_PROVIDERS, type AiProvider } from "@/lib/hr/ai/providers";

import { ApiKeyInput } from "../../_components/api-key-field";
import { callApi } from "../../_components/call-api";
import { useHr } from "../../_components/hr-provider";
import { NotReadyNotice } from "../../_components/not-ready-notice";
import { ConfirmButton } from "../../_components/record-dialog";

const API = "/api/hr/ai";

interface Connection {
  id: string;
  provider: AiProvider;
  model: string;
  key_hint: string;
  status: "active" | "waiting";
}

interface Settings {
  connections: Connection[];
  canStore: boolean;
}

const describe = ({ provider, model, key_hint }: Connection) =>
  `${AI_PROVIDERS[provider].label}, ${model}, key ending ${key_hint}`;

function KeyForm({
  isLive,
  onSaved,
}: Readonly<{ isLive: boolean; onSaved: (status: "active" | "waiting") => Promise<void> }>) {
  const id = useId();
  const [provider, setProvider] = useState<AiProvider>("anthropic");
  const [key, setKey] = useState("");
  const [models, setModels] = useState<string[] | null>(null);
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reset = () => {
    setModels(null);
    setModel("");
    setError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await callApi<{ models?: string[]; status?: "active" | "waiting" }>(API, "POST", {
      provider,
      key: key.trim(),
      ...(models ? { model } : {}),
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    if (result.data.models) return setModels(result.data.models);
    setKey("");
    reset();
    await onSaved(result.data.status ?? "active");
  };

  return (
    <form className="flex max-w-xl flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <Field>
        <FieldLabel htmlFor={`${id}-provider`}>1. Choose your AI company</FieldLabel>
        <NativeSelect
          id={`${id}-provider`}
          value={provider}
          onChange={(event) => {
            setProvider(event.target.value as AiProvider);
            setKey("");
            reset();
          }}
        >
          {Object.entries(AI_PROVIDERS).map(([value, { label }]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription>
          <a
            href={AI_PROVIDERS[provider].keyUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1"
          >
            Get a key
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-key`}>2. Paste your API key</FieldLabel>
        <ApiKeyInput
          id={`${id}-key`}
          value={key}
          required
          minLength={16}
          maxLength={400}
          onChange={(event) => {
            setKey(event.target.value);
            reset();
          }}
        />
        <FieldDescription>
          {isLive
            ? "It is locked before it is saved. Nobody can read it back, including you."
            : "It stays in this browser, hidden from page scripts, until you close it."}
        </FieldDescription>
      </Field>
      {models && (
        <Field>
          <FieldLabel htmlFor={`${id}-model`}>3. Choose a model</FieldLabel>
          <NativeSelect id={`${id}-model`} value={model} required onChange={(event) => setModel(event.target.value)}>
            <NativeSelectOption value="">Choose…</NativeSelectOption>
            {models.map((name) => (
              <NativeSelectOption key={name} value={name}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription>
            These are the models your key can use. Bigger ones cost more for each answer.
          </FieldDescription>
        </Field>
      )}
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" className="w-fit" disabled={busy || !key.trim() || (models !== null && !model)}>
        {busy && <Spinner data-icon="inline-start" />}
        {models ? "Save and use this AI" : "Check my key"}
      </Button>
    </form>
  );
}

export function AiConnection() {
  const { workspace, can } = useHr();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await callApi<Settings>(API, "GET");
    if (result.ok) {
      setSettings(result.data);
      setError(null);
    } else setError(result.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (method: "PATCH" | "DELETE", id: string, message: string) => {
    const result = await callApi(API, method, { id });
    if (result.ok) toast.add({ type: "success", title: message });
    else toast.add({ type: "error", title: "Change not saved", description: result.message });
    await load();
  };

  const builtIn =
    workspace.mode === "live"
      ? { title: "Built-in AI", text: "Included with the app. It is used until you add your own key." }
      : { title: "Built-in answers", text: "Simple answers without AI. Add your own key below to use real AI here." };
  const active = settings?.connections.find((row) => row.status === "active");
  const waiting = settings?.connections.find((row) => row.status === "waiting");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your AI</CardTitle>
        <CardDescription>
          Use your own account with any of these AI companies. Only owners, administrators and IT can open this page.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>AI settings could not be loaded</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
            <AlertAction>
              <Button size="sm" variant="outline" onClick={() => void load()}>
                Try again
              </Button>
            </AlertAction>
          </Alert>
        )}
        {!settings && !error && <Skeleton className="h-24" />}
        {settings && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <CircleCheck className="size-4" aria-hidden="true" />
                <span className="font-medium">{active ? "Your own AI is on" : builtIn.title}</span>
                <Badge variant="secondary">In use</Badge>
              </div>
              <p className="text-muted-foreground text-sm break-words">{active ? describe(active) : builtIn.text}</p>
            </div>
            {active && (
              <ConfirmButton
                label="Remove"
                title="Remove this key?"
                description="The app goes back to the built-in AI. Your key is deleted from here, not from the AI company."
                confirmLabel="Remove key"
                onConfirm={() => change("DELETE", active.id, "Key removed")}
              />
            )}
          </div>
        )}
        {waiting && (
          <Alert>
            <ShieldAlert />
            <AlertTitle>
              {can.admin ? "IT added a key. Do you approve it?" : "Waiting for an owner to approve"}
            </AlertTitle>
            <AlertDescription className="flex flex-col gap-3">
              <p>
                {describe(waiting)}. Whoever owns that AI account may be able to read your team's questions, so check it
                belongs to your company.
              </p>
              <div className="flex flex-wrap gap-2">
                {can.admin && (
                  <Button size="sm" onClick={() => void change("PATCH", waiting.id, "Your own AI is on")}>
                    Approve
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => void change("DELETE", waiting.id, "Key removed")}>
                  {can.admin ? "Decline" : "Withdraw"}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        {settings &&
          (settings.canStore ? (
            <KeyForm
              isLive={workspace.mode === "live"}
              onSaved={async (status) => {
                toast.add({
                  type: "success",
                  title: status === "active" ? "Your own AI is on" : "Key saved",
                  description: status === "active" ? undefined : "An owner or administrator needs to approve it.",
                });
                await load();
              }}
            />
          ) : (
            <NotReadyNotice what="Adding your own AI key" />
          ))}
      </CardContent>
    </Card>
  );
}
