"use client";

import { useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

import { AuthField } from "./auth-field";
import { DemoNotice } from "./demo-notice";

const emailSchema = z.object({ email: z.email({ message: "Please enter a valid email address." }) });
const passwordSchema = z.object({
  password: z.string().min(10, { message: "Password must be at least 10 characters." }),
});

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const form = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

  if (!isSupabaseConfigured()) return <DemoNotice />;
  if (sent) {
    return (
      <Alert role="status">
        <AlertTitle>Check your email</AlertTitle>
        <AlertDescription>If that address has an account, a reset link is on its way.</AlertDescription>
      </Alert>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async ({ email }) => {
        // The same answer either way, so this page never reveals who has an account.
        await createSupabaseBrowserClient().auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/update-password`,
        });
        setSent(true);
      })}
    >
      <FieldGroup>
        <AuthField control={form.control} name="email" label="Email Address" type="email" autoComplete="email" />
      </FieldGroup>
      <Button type="submit" disabled={form.formState.isSubmitting}>
        Send reset link
      </Button>
    </form>
  );
}

export function UpdatePasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: "" },
  });

  if (!isSupabaseConfigured()) return <DemoNotice />;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async ({ password }) => {
        const { error: updateError } = await createSupabaseBrowserClient().auth.updateUser({ password });
        if (updateError) setError(updateError.message);
        else window.location.assign("/dashboard/hr");
      })}
    >
      <FieldGroup>
        <AuthField
          control={form.control}
          name="password"
          label="New Password"
          type="password"
          autoComplete="new-password"
        />
      </FieldGroup>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={form.formState.isSubmitting}>
        Save password
      </Button>
    </form>
  );
}
