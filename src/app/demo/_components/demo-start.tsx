"use client";

import { useId, useState } from "react";

import { cn } from "cn";
import {
  ArrowRight,
  BriefcaseBusiness,
  HardHat,
  Laptop,
  type LucideIcon,
  Scale,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { type DemoRole, demoLink, PERSONAS } from "@/lib/demo/people";
import { MAIN_INDUSTRIES, OTHER_INDUSTRIES } from "@/lib/hr/industries";

const ICONS: Record<DemoRole, LucideIcon> = {
  owner: BriefcaseBusiness,
  hr_manager: Users,
  manager: HardHat,
  payroll: Wallet,
  legal: Scale,
  it: Laptop,
  employee: UserRound,
};
const TRY: Record<DemoRole, string> = {
  owner: "Reports, hiring plans, access and AI rules",
  hr_manager: "Hire someone, fix a permit, answer staff",
  manager: "Approve leave, publish a rota, start a review",
  payroll: "Approve hours, run pay, send an invoice",
  legal: "Act on a contract, renew insurance",
  it: "AI safety, connected services",
  employee: "Ask for leave, claim money back, ask HR",
};

/** Two choices, then straight into the app: what kind of company, and who to be. */
export function DemoStart({ business: chosen }: Readonly<{ business: string }>) {
  const id = useId();
  const [business, setBusiness] = useState(chosen);
  const isMain = MAIN_INDUSTRIES.some(({ value }) => value === business);
  return (
    <>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold">What kind of company?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {MAIN_INDUSTRIES.map(({ value, label, description, icon: Icon }) => (
            <Button
              key={value}
              variant="outline"
              aria-pressed={business === value}
              className="aria-pressed:border-primary aria-pressed:ring-primary h-auto justify-start gap-3 p-4 text-left aria-pressed:ring-1"
              onClick={() => setBusiness(value)}
            >
              <Icon className="size-5" data-icon="inline-start" />
              <span className="flex flex-col">
                <span className="text-base font-medium">{label}</span>
                <span className="text-muted-foreground font-normal">{description}</span>
              </span>
            </Button>
          ))}
        </div>
        <Field className="max-w-xs">
          <FieldLabel htmlFor={id}>Or another kind</FieldLabel>
          <NativeSelect
            id={id}
            value={isMain ? "" : business}
            onChange={(event) => setBusiness(event.target.value || MAIN_INDUSTRIES[0].value)}
          >
            <NativeSelectOption value="">Choose</NativeSelectOption>
            {OTHER_INDUSTRIES.map(({ value, label }) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      </fieldset>
      <section aria-labelledby={`${id}-people`} className="flex flex-col gap-4">
        <h2 id={`${id}-people`} className="text-lg font-semibold">
          Who do you want to be?
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PERSONAS.map(({ role, label, name, summary }) => {
            const Icon = ICONS[role];
            return (
              <Card key={role}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                  </CardTitle>
                  <CardDescription>{name}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-2 text-sm">
                  <p>{summary}</p>
                  <p className="text-muted-foreground">Try: {TRY[role]}.</p>
                </CardContent>
                <CardFooter>
                  <a
                    className={cn(buttonVariants({ variant: role === "owner" ? "default" : "outline" }), "w-full")}
                    href={demoLink(role, undefined, business)}
                  >
                    Open as {label}
                    <ArrowRight data-icon="inline-end" />
                  </a>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}
