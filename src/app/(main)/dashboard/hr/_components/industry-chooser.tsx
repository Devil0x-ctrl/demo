"use client";

import { useState } from "react";

import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { INDUSTRIES } from "@/lib/hr/industries";

import { useHr } from "./hr-provider";

export function IndustryOptions({ onChosen }: Readonly<{ onChosen?: () => void }>) {
  const { workspace, updateOrganisation } = useHr();
  const [saving, setSaving] = useState(false);
  const current = workspace.organisation.industry;

  const choose = async (value: string, label: string) => {
    setSaving(true);
    const saved = await updateOrganisation({ industry: value }, `Set up for ${label.toLowerCase()}`);
    setSaving(false);
    if (saved) onChosen?.();
  };

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {INDUSTRIES.map(({ value, label, description, icon: Icon }) => (
        <Button
          key={value}
          variant="outline"
          disabled={saving}
          aria-pressed={current === value}
          className={cn(
            "h-auto min-w-0 items-start justify-start gap-3 p-3 text-left whitespace-normal",
            current === value && "border-primary",
          )}
          onClick={() => void choose(value, label)}
        >
          <Icon data-icon="inline-start" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium">{label}</span>
            <span className="text-muted-foreground text-xs font-normal">{description}</span>
          </span>
        </Button>
      ))}
    </div>
  );
}

export function ChangeIndustryButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        Change industry
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>What kind of business are you?</DialogTitle>
            <DialogDescription>
              The menu, forms, proposals and reminders change to match. Nothing you have saved is deleted.
            </DialogDescription>
          </DialogHeader>
          <IndustryOptions onChosen={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
