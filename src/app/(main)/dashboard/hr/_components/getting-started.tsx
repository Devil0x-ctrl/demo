"use client";

import Link from "next/link";

import { cn } from "cn";
import { ArrowRight, CircleDashed } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { currentPayRate, isCurrentEmployee, latestRightToWork } from "@/lib/hr/metrics";

import { useHr } from "./hr-provider";

/** Guides a new company through setup, one step at a time. Disappears once everything is done. */
export function GettingStarted() {
  const { data, workspace, can } = useHr();
  const people = data.employees.filter((person) => isCurrentEmployee(person));
  const checked = new Set(latestRightToWork(data).map((check) => check.employee_id));
  const hasPeople = people.length > 0;

  const steps = [
    {
      title: "Tell us about your company",
      detail: "Your industry and size",
      href: "/dashboard/hr/organisation",
      done: Boolean(workspace.organisation.industry && workspace.organisation.employee_band),
      show: can.admin,
    },
    {
      title: "Add your people",
      detail: "Everything else builds on this list",
      href: "/dashboard/hr/employees",
      done: hasPeople,
      show: true,
    },
    {
      title: "Set everyone's pay",
      detail: "Needed for pay runs",
      href: "/dashboard/hr/pay-rates",
      done: hasPeople && people.every((person) => currentPayRate(data, person.id)),
      show: can.payroll,
    },
    {
      title: "Record right-to-work checks",
      detail: "One for each person",
      href: "/dashboard/hr/visa-status",
      done: hasPeople && people.every((person) => checked.has(person.id)),
      show: true,
    },
    {
      title: "Publish your first policy",
      detail: "Everyone can read published policies",
      href: "/dashboard/hr/policies",
      done: data.policies.some((policy) => policy.status === "published"),
      show: true,
    },
  ].filter((step) => step.show);
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);

  // The demo is there to look around, not to set up.
  if (!next || workspace.mode === "demo") return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Get set up</CardTitle>
        <CardDescription>
          {done} of {steps.length} steps done
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {steps
            .filter((step) => !step.done)
            .map((step) => (
              <Item key={step.title} size="sm" variant={step === next ? "outline" : "default"}>
                <ItemMedia variant="icon">
                  <CircleDashed className="text-muted-foreground" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{step.title}</ItemTitle>
                  <ItemDescription>{step.detail}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Link
                    className={cn(buttonVariants({ size: "sm", variant: step === next ? "default" : "ghost" }))}
                    href={step.href}
                  >
                    {step === next ? "Do this next" : "Open"}
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </ItemActions>
              </Item>
            ))}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
