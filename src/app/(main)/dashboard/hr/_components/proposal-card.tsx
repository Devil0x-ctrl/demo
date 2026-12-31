"use client";

import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

/** Something the assistant suggests. Only a person can say yes. */
export interface ProposalProps {
  title: string;
  lines: string[];
  /** Shown instead of the usual buttons when it cannot be done yet. */
  blocked?: ReactNode;
  confirmLabel: string;
  outcome: string | null;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function Proposal({ title, lines, blocked, confirmLabel, outcome, onConfirm, onDismiss }: ProposalProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Card size="sm" className="max-w-lg">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{outcome ?? "Nothing changes until you approve this."}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-1">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </CardContent>
      {!outcome && blocked && <CardFooter className="flex-wrap gap-2">{blocked}</CardFooter>}
      {!outcome && !blocked && (
        <CardFooter className="gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={onDismiss}>
            No thanks
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
