"use client";

import { type FormEvent, useId, useState } from "react";

import { CircleCheck } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { LEGAL } from "@/config/legal";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";

interface ContactFormProps {
  /** Already known when someone is logged in. */
  name?: string;
  email?: string;
  company?: string;
  topic?: ContactTopic;
}

export function ContactForm({ name = "", email = "", company = "", topic = "question" }: Readonly<ContactFormProps>) {
  const id = useId();
  const [values, setValues] = useState({ name, email, company, topic, message: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((previous) => ({ ...previous, [key]: event.target.value }));

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (response.ok) setIsSent(true);
      else {
        const { message } = (await response.json().catch(() => ({}))) as { message?: string };
        setError(message ?? "Your message was not sent. Try again.");
      }
    } catch {
      setError("No connection. Check your internet and try again. Your message is still here.");
    }
    setBusy(false);
  };

  if (isSent) {
    return (
      <Alert>
        <CircleCheck />
        <AlertTitle>Message sent</AlertTitle>
        <AlertDescription>
          We will reply to {values.email} within {LEGAL.replyWithin}.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form className="flex max-w-xl flex-col gap-5" onSubmit={(event) => void send(event)}>
      <Field>
        <FieldLabel htmlFor={`${id}-topic`}>What is it about?</FieldLabel>
        <NativeSelect id={`${id}-topic`} value={values.topic} onChange={set("topic")}>
          {Object.entries(CONTACT_TOPICS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>Your name</FieldLabel>
          <Input
            id={`${id}-name`}
            autoComplete="name"
            required
            maxLength={120}
            value={values.name}
            onChange={set("name")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>Your email</FieldLabel>
          <Input
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={values.email}
            onChange={set("email")}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-company`}>Company, if you have one</FieldLabel>
        <Input
          id={`${id}-company`}
          autoComplete="organization"
          maxLength={160}
          value={values.company}
          onChange={set("company")}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-message`}>Your message</FieldLabel>
        <Textarea
          id={`${id}-message`}
          rows={6}
          required
          minLength={10}
          maxLength={4000}
          aria-describedby={`${id}-help`}
          value={values.message}
          onChange={set("message")}
        />
        <FieldDescription id={`${id}-help`}>
          Do not send passwords, bank details or anybody's medical details.
        </FieldDescription>
      </Field>
      {/* Hidden from people. Programs that fill in every box give themselves away here. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Leave this empty</label>
        <input id={`${id}-website`} tabIndex={-1} autoComplete="off" value={values.website} onChange={set("website")} />
      </div>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" className="w-fit" disabled={busy}>
        {busy && <Spinner data-icon="inline-start" />}
        Send message
      </Button>
    </form>
  );
}
