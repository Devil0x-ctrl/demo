"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

/** The database asks for the same. */
const SHORTEST_REASON = 10;

interface StartGateProps {
  name: string;
  /** What is missing. */
  gaps: string[];
  onClose: () => void;
  /** Returns true once saved. */
  onStart: (reason: string) => Promise<boolean>;
}

/** Stops someone who is not cleared from starting, unless a person says why and puts their name to it. */
export function StartGate({ name, gaps, onClose, onStart }: Readonly<StartGateProps>) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const isLongEnough = reason.trim().length >= SHORTEST_REASON;

  const start = async () => {
    setIsSaving(true);
    const isDone = await onStart(reason.trim());
    setIsSaving(false);
    if (isDone) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{name} is not cleared to start</DialogTitle>
          <DialogDescription>Sort these out first. Press Edit on their page to record them.</DialogDescription>
        </DialogHeader>
        <ul className="bg-destructive/10 text-destructive flex list-disc flex-col gap-1 rounded-lg p-3 pl-7">
          {gaps.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
        <Field>
          <FieldLabel htmlFor={id}>Why must they start without this?</FieldLabel>
          <Textarea
            id={id}
            value={reason}
            maxLength={500}
            aria-describedby={`${id}-help`}
            onChange={(event) => setReason(event.target.value)}
          />
          <FieldDescription id={`${id}-help`}>
            Your name, the date and this reason are kept on their record and in the proof file. It does not protect you
            from a fine.
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onClose}>
            Do not start them
          </Button>
          <Button variant="destructive" disabled={!isLongEnough || isSaving} onClick={() => void start()}>
            Start anyway
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
