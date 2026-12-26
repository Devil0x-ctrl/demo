"use client";

import { useState } from "react";

import Link from "next/link";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

import { AuthField } from "./auth-field";
import { DemoNotice } from "./demo-notice";
import { ProviderButtons } from "./provider-buttons";

const formSchema = z.object({
  email: z.email({ message: "Please enter a valid email address." }),
  password: z.string().min(1, { message: "Please enter your password." }),
});

type LoginValues = z.infer<typeof formSchema>;

export function LoginForm({ next }: Readonly<{ next?: string }>) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
  });
  const { isSubmitting } = form.formState;

  if (!isSupabaseConfigured()) return <DemoNotice />;

  const onSubmit = async (values: LoginValues) => {
    setError(null);
    const { error: signInError } = await createSupabaseBrowserClient().auth.signInWithPassword(values);
    if (signInError) {
      setError(
        signInError.code === "email_not_confirmed"
          ? "Confirm your email address first. Check your inbox for the link."
          : "That email and password do not match an account.",
      );
      return;
    }
    // A full page load makes the server read the new session.
    window.location.assign(safeRedirectPath(next));
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <AuthField
          control={form.control}
          name="email"
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
        />
        <AuthField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          placeholder="••••••••"
          autoComplete="current-password"
        />
      </FieldGroup>
      {error && <FieldError>{error}</FieldError>}
      <Button className="w-full" type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner data-icon="inline-start" />}
        Login
      </Button>
      <ProviderButtons next={safeRedirectPath(next)} />
      <Link
        prefetch={false}
        href="/auth/v2/forgot-password"
        className="text-muted-foreground text-center text-sm hover:underline"
      >
        Forgot your password?
      </Link>
    </form>
  );
}
