"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { getSignInProviders, type SignInProvider } from "@/lib/auth-providers";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/** Google and Microsoft sign-in. Shows nothing until they are switched on. */
export function ProviderButtons({ next }: Readonly<{ next: string }>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const providers = getSignInProviders();
  if (providers.length === 0) return null;

  const signIn = async (provider: SignInProvider) => {
    setBusy(true);
    setError(null);
    const { error: signInError } = await createSupabaseBrowserClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        // Microsoft only shares the email address when asked.
        ...(provider === "azure" ? { scopes: "email" } : {}),
      },
    });
    if (signInError) {
      setBusy(false);
      setError("That sign-in is not available. Use your email and password.");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {providers.map(({ id, label }) => (
        <Button
          key={id}
          type="button"
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void signIn(id)}
        >
          Continue with {label}
        </Button>
      ))}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
