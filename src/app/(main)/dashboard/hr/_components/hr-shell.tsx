"use client";

import type { ReactNode } from "react";

import { CircleAlert, FlaskConical } from "lucide-react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { ChatButton } from "./chat-button";
import { useHr } from "./hr-provider";

export function HrShell({ children }: Readonly<{ children: ReactNode }>) {
  const { workspace, status, error, reload, resetSampleData } = useHr();

  if (status === "loading") {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <span className="sr-only">Loading your HR workspace</span>
        <Skeleton className="h-16 w-full max-w-md" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>Your HR records could not be loaded</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
        <AlertAction>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            Try again
          </Button>
        </AlertAction>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-16 print:pb-0">
      {workspace.mode === "demo" && (
        <Alert>
          <FlaskConical />
          <AlertTitle>Sample workspace</AlertTitle>
          <AlertDescription className="pt-3 sm:pt-0">
            Changes are saved in this browser only. Do not enter real employee details until a database is connected.
          </AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={() => void resetSampleData()}>
              Reset sample
            </Button>
          </AlertAction>
        </Alert>
      )}
      {children}
      <ChatButton />
    </div>
  );
}
