"use client";

import { type ReactNode, useId, useState } from "react";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/hr/format";
import { type PortalKind, type PortalRepair, REPAIR_STAGES } from "@/lib/hr/lettings/portal";

import { Problem, RunButton, useRun } from "./act-button";

const when = (moment: string) =>
  new Date(moment).toLocaleString("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

function Messages({ repair, reader }: Readonly<{ repair: PortalRepair; reader: PortalKind }>) {
  const { run, isBusy, error } = useRun();
  const [message, setMessage] = useState("");
  const [isWriting, setIsWriting] = useState(repair.notes.length > 0);
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      {repair.notes.length > 0 && (
        <ol className="flex flex-col gap-2" aria-label="Messages">
          {repair.notes.map((note) => {
            const isMine = note.author_kind === reader;
            return (
              <li
                key={`${note.created_at}${note.body}`}
                className={cn(
                  "flex max-w-[85%] flex-col gap-0.5 rounded-2xl px-4 py-2.5",
                  isMine ? "bg-primary text-primary-foreground self-end" : "bg-muted self-start",
                )}
              >
                <span className="break-words whitespace-pre-line">{note.body}</span>
                <span className="text-xs opacity-75">
                  {isMine ? "You" : note.author_name}, {when(note.created_at)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {!isWriting && (
        <Button variant="outline" className="self-start" onClick={() => setIsWriting(true)}>
          Send a message
        </Button>
      )}
      {isWriting && (
        <form
          className="flex flex-col items-start gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (message.trim() && (await run("message", repair.id, { message }))) setMessage("");
          }}
        >
          <Field>
            <FieldLabel htmlFor={id}>Send a message about this</FieldLabel>
            <Textarea id={id} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
          </Field>
          <Problem text={error} />
          <RunButton type="submit" variant="outline" isBusy={isBusy} disabled={!message.trim()}>
            Send
          </RunButton>
        </form>
      )}
    </div>
  );
}

/** One repair with its stage, dates and messages. Anything it needs from the reader goes in `children`. */
export function RepairCard({
  repair,
  reader,
  detail,
  children,
}: Readonly<{ repair: PortalRepair; reader: PortalKind; detail?: string; children?: ReactNode }>) {
  const dates = [
    repair.reported_on && `Reported ${formatDate(String(repair.reported_on))}`,
    repair.visit_on && repair.status === "booked" && `visit on ${formatDate(String(repair.visit_on))}`,
  ].filter(Boolean);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="break-words">{repair.title}</CardTitle>
        <CardDescription>{[detail, dates.join(", ")].filter(Boolean).join(". ")}</CardDescription>
        <CardAction>
          <Badge variant={repair.status === "completed" ? "secondary" : "outline"}>
            {REPAIR_STAGES[repair.status] ?? repair.status}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {children}
        <Messages repair={repair} reader={reader} />
      </CardContent>
    </Card>
  );
}
