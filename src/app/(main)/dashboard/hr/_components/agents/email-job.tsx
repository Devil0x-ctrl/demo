"use client";

import { useId, useState } from "react";

import { Mail, Send, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { EmailJob } from "@/lib/hr/agents/jobs";
import { type EmailWords, fillGaps, WORDS } from "@/lib/hr/agents/words";

import { callApi } from "../call-api";
import { useHr } from "../hr-provider";
import type { useAgents } from "./use-agents";

const STYLES = ["Warmer", "Shorter", "Firmer but polite"];

function EmailForm({
  job,
  canSend,
  agents,
  onDone,
}: Readonly<{ job: EmailJob; canSend: boolean; agents: ReturnType<typeof useAgents>; onDone: () => void }>) {
  const id = useId();
  const { workspace, reload } = useHr();
  const isLive = workspace.mode === "live";
  const fill = (words: EmailWords): EmailWords => ({
    subject: fillGaps(words.subject, job.values),
    body: fillGaps(words.body, job.values),
  });
  const [words, setWords] = useState(() => fill(WORDS[job.words]));
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState<"ai" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const link = job.path && isLive ? `${window.location.origin}${job.path}` : null;

  const improve = async (style: string) => {
    if (!style.trim() || busy) return;
    setBusy("ai");
    setError(null);
    const result = await callApi<EmailWords>("/api/hr/agents/write", "POST", {
      kind: job.words,
      ask: style.trim(),
      ...(isLive ? {} : { role: workspace.role }),
    });
    setBusy(null);
    if (result.ok) setWords(fill(result.data));
    else setError(result.message);
  };

  const send = async () => {
    setBusy("send");
    setError(null);
    if (!isLive) {
      await agents.note(job.agent, job.id, "sent");
      toast.add({ type: "success", title: "Marked as sent", description: "This is a demo, so no email left the app." });
      onDone();
      return;
    }
    const result = await callApi<{ sentTo: string }>("/api/hr/agents/send", "POST", {
      agent: job.agent,
      record: job.id,
      words,
    });
    setBusy(null);
    if (!result.ok) return setError(result.message);
    toast.add({ type: "success", title: "Email sent", description: `It went to ${result.data.sentTo}.` });
    onDone();
    agents.refresh();
    await reload();
  };

  const openMail = async () => {
    const body = [
      words.body,
      ...(link ? [`${job.path?.startsWith("/i/") ? "View the invoice" : "Read it"}: ${link}`] : []),
    ];
    window.location.assign(
      `mailto:${encodeURIComponent(job.to)}?subject=${encodeURIComponent(words.subject)}&body=${encodeURIComponent(body.join("\n\n").replaceAll("\n", "\r\n"))}`,
    );
    await agents.note(job.agent, job.id, "opened");
    onDone();
  };

  const isReady = words.subject.trim().length >= 3 && words.body.trim().length >= 20;
  const showSend = canSend || !isLive;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <p className="text-sm break-words">
        <span className="text-muted-foreground">To </span>
        {job.to}
      </p>
      <Field>
        <FieldLabel htmlFor={`${id}-subject`}>Subject</FieldLabel>
        <Input
          id={`${id}-subject`}
          maxLength={150}
          value={words.subject}
          onChange={(event) => setWords({ ...words, subject: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-body`}>Message</FieldLabel>
        <Textarea
          id={`${id}-body`}
          className="min-h-56"
          maxLength={3000}
          value={words.body}
          onChange={(event) => setWords({ ...words, body: event.target.value })}
        />
        {job.path !== null && (
          <FieldDescription>
            A private link to the {job.agent === "invoices" ? "invoice" : "proposal"} is added underneath.
          </FieldDescription>
        )}
      </Field>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void improve(ask);
        }}
      >
        <Field>
          <FieldLabel htmlFor={`${id}-ask`}>
            <Sparkles className="size-4" aria-hidden="true" />
            Ask the AI to rewrite it
          </FieldLabel>
          <div className="flex gap-2">
            <Input
              id={`${id}-ask`}
              maxLength={200}
              placeholder="Such as: thank them for their patience"
              value={ask}
              onChange={(event) => setAsk(event.target.value)}
            />
            <Button type="submit" variant="outline" disabled={busy !== null || ask.trim().length < 2}>
              {busy === "ai" && <Spinner data-icon="inline-start" />}
              Rewrite
            </Button>
          </div>
          <FieldDescription>It starts again from the standard words, and never sees who it is for.</FieldDescription>
        </Field>
        <div className="flex flex-wrap gap-2">
          {STYLES.map((style) => (
            <Button
              key={style}
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy !== null}
              onClick={() => void improve(style)}
            >
              {style}
            </Button>
          ))}
        </div>
      </form>
      {error && <FieldError>{error}</FieldError>}
      <DialogFooter>
        {(isLive || !showSend) && (
          <Button
            variant={showSend ? "outline" : "default"}
            disabled={busy !== null || !isReady}
            onClick={() => void openMail()}
          >
            <Mail data-icon="inline-start" />
            Open in my email app
          </Button>
        )}
        {showSend && (
          <Button disabled={busy !== null || !isReady} onClick={() => void send()}>
            {busy === "send" ? <Spinner data-icon="inline-start" /> : <Send data-icon="inline-start" />}
            Send email
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}

/** Nothing is sent until someone has read it here and pressed the button. */
export function EmailJobButton({
  job,
  canSend,
  agents,
}: Readonly<{ job: EmailJob; canSend: boolean; agents: ReturnType<typeof useAgents> }>) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" aria-label={`Read the email: ${job.title}`} />}>
        Read & send
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{job.title}</DialogTitle>
          <DialogDescription>{job.why} Change anything you like before it goes.</DialogDescription>
        </DialogHeader>
        <EmailForm job={job} canSend={canSend} agents={agents} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
