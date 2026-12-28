"use client";

import { useId, useState } from "react";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { AuthorKind, PortalKind } from "@/lib/hr/lettings/portal";

import { NotReadyNotice } from "../../../_components/not-ready-notice";
import { useRecordNotes } from "./use-record-links";

const NAMES: Record<AuthorKind, string> = {
  staff: "Team",
  tenant: "Tenant",
  landlord: "Landlord",
  trade: "Tradesperson",
};
const READERS: PortalKind[] = ["tenant", "landlord", "trade"];

const when = (moment: string) =>
  new Date(moment).toLocaleString("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Everything said about a repair, with who can see each message. */
export function Conversation({ recordId }: Readonly<{ recordId: string }>) {
  const { notes, photos, state, addNote } = useRecordNotes(recordId);
  const [body, setBody] = useState("");
  const [shared, setShared] = useState<PortalKind[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const id = useId();

  if (state === "loading") return null;
  if (state === "missing") return <NotReadyNotice what="Messages and photos" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Messages and history</CardTitle>
        <CardDescription>
          {state === "error"
            ? "These could not be loaded. Reload the page to try again."
            : "What everyone has said and done, oldest first."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((photo, index) => (
              <li key={photo.id}>
                <a href={photo.image} download={`repair-photo-${index + 1}.jpg`}>
                  {/* biome-ignore lint/performance/noImgElement: a private photo kept inside the record */}
                  <img
                    src={photo.image}
                    alt={`From the tenant, ${index + 1}`}
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}
        {notes.length === 0 ? (
          <p className="text-muted-foreground text-sm">No messages yet.</p>
        ) : (
          <ol className="flex flex-col gap-4 text-sm">
            {notes.map((note) => (
              <li key={note.id} className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{note.author_name}</span>
                  <Badge variant="outline">{NAMES[note.author_kind]}</Badge>
                  <span className="text-muted-foreground text-xs">{when(note.created_at)}</span>
                </span>
                <span className="break-words whitespace-pre-line">{note.body}</span>
                {note.author_kind === "staff" && (
                  <span className="text-muted-foreground text-xs">
                    {note.shared_with.length > 0
                      ? `Seen by: ${note.shared_with.map((kind) => NAMES[kind].toLowerCase()).join(", ")}`
                      : "Only your team can see this"}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        <form
          className="flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!body.trim() || isBusy) return;
            setIsBusy(true);
            if (await addNote(body.trim(), shared)) setBody("");
            setIsBusy(false);
          }}
        >
          <Field>
            <FieldLabel htmlFor={id}>Add a message or note</FieldLabel>
            <Textarea id={id} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} />
          </Field>
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <legend className={cn("text-muted-foreground mb-2")}>Who should see it on their page?</legend>
            {READERS.map((kind) => (
              <Field key={kind} orientation="horizontal" className="w-auto">
                <Checkbox
                  id={`${id}-${kind}`}
                  checked={shared.includes(kind)}
                  onCheckedChange={(checked) =>
                    setShared(checked ? [...shared, kind] : shared.filter((item) => item !== kind))
                  }
                />
                <FieldLabel htmlFor={`${id}-${kind}`}>{NAMES[kind]}</FieldLabel>
              </Field>
            ))}
          </fieldset>
          <Button type="submit" variant="outline" className="self-start" disabled={isBusy || !body.trim()}>
            {shared.length > 0 ? "Send" : "Save for the team"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
