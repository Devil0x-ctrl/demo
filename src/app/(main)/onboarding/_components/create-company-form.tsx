"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { createCompany } from "../actions";

export function CreateCompanyForm() {
  const [state, action, pending] = useActionState(createCompany, { error: null });

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field data-invalid={Boolean(state.error)}>
        <FieldLabel htmlFor="company-name">Company name</FieldLabel>
        <Input
          id="company-name"
          name="name"
          required
          minLength={2}
          maxLength={160}
          autoComplete="organization"
          aria-invalid={Boolean(state.error)}
        />
        {state.error && <FieldError>{state.error}</FieldError>}
      </Field>
      <Button type="submit" disabled={pending}>
        Create company
      </Button>
    </form>
  );
}
