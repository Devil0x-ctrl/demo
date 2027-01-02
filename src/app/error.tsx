"use client";

import { Button } from "@/components/ui/button";

/** Shown instead of a blank page when something fails, such as the database not answering. */
export default function ErrorPage({ reset }: Readonly<{ reset: () => void }>) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">This page did not load</h1>
      <p className="text-muted-foreground">
        Nothing you saved has been lost. Try again, and if it keeps happening wait a few minutes.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
