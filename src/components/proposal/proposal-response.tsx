"use client";

import { type FormEvent, useState } from "react";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/** Lets a customer accept or decline. The database checks the link, the date and that it is still open. */
export function ProposalResponse({ token, business }: Readonly<{ token: string; business: string }>) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const answer = async (accept: boolean) => {
    if (name.trim().length < 2) {
      setProblem("Enter your full name.");
      return;
    }
    setProblem(null);
    setSaving(true);
    try {
      const response = await fetch("/api/hr/proposals/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, accept, name: name.trim() }),
      });
      const result = (await response.json()) as { message?: string };
      if (response.ok) router.refresh();
      else setProblem(result.message ?? "Your answer was not saved. Please try again.");
    } catch {
      setProblem("Your answer was not saved. Check your connection and try again.");
    }
    setSaving(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Would you like to go ahead?</CardTitle>
        <CardDescription>
          Accepting tells {business} you agree to the work, price and terms above. You can only answer once.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void answer(true);
          }}
        >
          <Field className="max-w-sm" data-invalid={Boolean(problem)}>
            <FieldLabel htmlFor="responder">Your full name</FieldLabel>
            <Input
              id="responder"
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            {problem && <FieldError>{problem}</FieldError>}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              {saving && <Spinner data-icon="inline-start" />}
              Accept proposal
            </Button>
            <Button variant="outline" disabled={saving} onClick={() => void answer(false)}>
              No thank you
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
