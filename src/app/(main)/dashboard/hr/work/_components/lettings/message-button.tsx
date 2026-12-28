"use client";

import { useId, useState } from "react";

import { Copy, Mail } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { isEmail } from "@/lib/hr/invoice";
import { type Message, messagesFor } from "@/lib/hr/lettings/messages";
import type { WorkRecord } from "@/lib/hr/types";

import { useHr } from "../../../_components/hr-provider";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ type: "success", title: "Copied" });
  } catch {
    toast.add({ type: "error", title: "Your browser blocked copying", description: "Select the words and copy them." });
  }
}

/** Ready-written messages, opened in the person's own email app so they stay in charge of sending. */
export function MessageButton({ record, size }: Readonly<{ record: WorkRecord; size?: "sm" | "default" }>) {
  const { data, workspace } = useHr();
  const [draft, setDraft] = useState<Message | null>(null);
  const id = useId();
  const choices = messagesFor(record, {
    records: data.industry_records,
    customers: data.customers,
    business: data.billing_profiles[0]?.business_name ?? workspace.organisation.name,
  });
  if (choices.length === 0) return null;
  const hasEmail = draft ? isEmail(draft.to) : false;
  const mail = draft
    ? `mailto:${hasEmail ? encodeURIComponent(draft.to) : ""}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`
    : "";

  return (
    <>
      <Button size={size} variant="outline" onClick={() => setDraft(choices[0])}>
        <Mail data-icon="inline-start" />
        Write a message
      </Button>
      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        {draft && (
          <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-xl">
            <DialogHeader className="pr-8">
              <DialogTitle>Write a message</DialogTitle>
              <DialogDescription>Change anything you like. Nothing is sent until you send it.</DialogDescription>
            </DialogHeader>
            <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 py-1">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor={`${id}-kind`}>Message</FieldLabel>
                  <NativeSelect
                    id={`${id}-kind`}
                    className="w-full"
                    value={draft.id}
                    onChange={(event) => setDraft(choices.find((item) => item.id === event.target.value) ?? choices[0])}
                  >
                    {choices.map((item) => (
                      <NativeSelectOption key={item.id} value={item.id}>
                        {item.label}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <FieldDescription>
                    {hasEmail ? `To ${draft.to}` : "No email address is saved for them, so add it in your email app."}
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-subject`}>Subject</FieldLabel>
                  <Input
                    id={`${id}-subject`}
                    value={draft.subject}
                    onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-body`}>Words</FieldLabel>
                  <Textarea
                    id={`${id}-body`}
                    rows={12}
                    value={draft.body}
                    onChange={(event) => setDraft({ ...draft, body: event.target.value })}
                  />
                </Field>
              </FieldGroup>
            </div>
            <DialogFooter className="flex-row flex-wrap justify-end">
              <Button variant="outline" onClick={() => void copyText(draft.body)}>
                <Copy data-icon="inline-start" />
                Copy
              </Button>
              <a className={buttonVariants()} href={mail}>
                <Mail data-icon="inline-start" />
                Open in my email app
              </a>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
