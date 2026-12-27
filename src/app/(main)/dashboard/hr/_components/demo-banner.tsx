"use client";

import { FlaskConical } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { INDUSTRIES } from "@/lib/hr/industries";

import { useHr } from "./hr-provider";

export function DemoBanner() {
  const { workspace, updateOrganisation, resetSampleData } = useHr();
  return (
    <Alert>
      <FlaskConical />
      <AlertTitle>Live demo</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>Everything here is made up. It is your own copy, so click and change anything.</span>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            size="sm"
            aria-label="See the demo as"
            value={workspace.organisation.industry ?? ""}
            onChange={(event) => void updateOrganisation({ industry: event.target.value })}
          >
            {INDUSTRIES.map(({ value, label }) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button size="sm" variant="outline" onClick={() => void resetSampleData()}>
            Start again
          </Button>
          <a className={buttonVariants({ size: "sm", variant: "ghost" })} href="/demo/exit">
            Leave demo
          </a>
        </div>
      </AlertDescription>
    </Alert>
  );
}
