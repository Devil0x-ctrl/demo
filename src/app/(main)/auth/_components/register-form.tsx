"use client";

import { useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AgreeNote } from "@/components/legal-links";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { DEMO_EMAIL, leaveDemoTo } from "@/lib/demo-account";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

import { AuthField } from "./auth-field";
import { DemoNotice } from "./demo-notice";
import { ProviderButtons } from "./provider-buttons";

const formSchema = z
  .object({
    fullName: z.string().trim().min(2, { message: "Please enter your name." }),
    email: z.email({ message: "Please enter a valid email address." }),
    password: z.string().min(10, { message: "Password must be at least 10 characters." }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof formSchema>;

export function RegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<RegisterValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });
  const { isSubmitting } = form.formState;

  if (!isSupabaseConfigured()) return <DemoNotice />;

  if (sentTo) {
    return (
      <Alert role="status">
        <AlertTitle>Check your email</AlertTitle>
        <AlertDescription>
          If {sentTo} is new here, we have sent a link to confirm it. Open the link to finish setting up.
        </AlertDescription>
      </Alert>
    );
  }

  const onSubmit = async (values: RegisterValues) => {
    setError(null);
    if (values.email.trim().toLowerCase() === DEMO_EMAIL) {
      setError("That email is for the demo. Use your own.");
      return;
    }
    const { data, error: signUpError } = await createSupabaseBrowserClient().auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    });
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    if (data.session) window.location.assign(leaveDemoTo("/onboarding"));
    else setSentTo(values.email);
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <AuthField
          control={form.control}
          name="fullName"
          label="Full Name"
          placeholder="Your name"
          autoComplete="name"
        />
        <AuthField
          control={form.control}
          name="email"
          label="Work Email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
        />
        <AuthField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          placeholder="At least 10 characters"
          autoComplete="new-password"
        />
        <AuthField
          control={form.control}
          name="confirmPassword"
          label="Confirm Password"
          type="password"
          placeholder="••••••••"
          autoComplete="new-password"
        />
      </FieldGroup>
      {error && <FieldError>{error}</FieldError>}
      <Button className="w-full" type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner data-icon="inline-start" />}
        Create account
      </Button>
      <AgreeNote />
      <ProviderButtons next="/onboarding" />
    </form>
  );
}
