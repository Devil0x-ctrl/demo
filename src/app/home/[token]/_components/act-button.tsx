"use client";

import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import type { PortalAction, PortalAnswer } from "@/lib/hr/lettings/portal";

import { useAct } from "./portal-act";

/** Runs one action at a time and says plainly when it did not work. */
export function useRun() {
  const act = useAct();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: PortalAction, target: string | null, answer: PortalAnswer): Promise<boolean> => {
    if (isBusy) return false;
    setIsBusy(true);
    setError(null);
    const problem = await act(action, target, answer);
    setError(problem);
    setIsBusy(false);
    return problem === null;
  };
  return { run, isBusy, error, setError };
}

export function RunButton({
  isBusy,
  children,
  ...props
}: Readonly<{ isBusy: boolean; children: ReactNode } & React.ComponentProps<typeof Button>>) {
  return (
    <Button {...props} size="lg" disabled={isBusy || props.disabled}>
      {isBusy && <Spinner data-icon="inline-start" />}
      {children}
    </Button>
  );
}

export const Problem = ({ text }: Readonly<{ text: string | null }>) => text && <FieldError>{text}</FieldError>;
