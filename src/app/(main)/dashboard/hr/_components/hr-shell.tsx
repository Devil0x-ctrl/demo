"use client";

import type { ReactNode } from "react";

import { CircleAlert } from "lucide-react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { AgentRunner } from "./agents/agent-runner";
import { ChatButton } from "./chat-button";
import { DemoPanel } from "./demo/demo-panel";
import { DemoLock } from "./demo/locked-page";
import { PageHelper } from "./helper/page-helper";
import { useHr } from "./hr-provider";

export function HrShell({ children }: Readonly<{ children: ReactNode }>) {
  const { workspace, status, error, reload } = useHr();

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
      {workspace.mode === "demo" ? (
        <>
          <DemoPanel />
          <DemoLock>{children}</DemoLock>
          <PageHelper />
        </>
      ) : (
        children
      )}
      <AgentRunner />
      <ChatButton />
    </div>
  );
}
