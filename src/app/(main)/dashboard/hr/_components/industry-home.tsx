"use client";

import Link from "next/link";

import { cn } from "cn";
import { ArrowRight, FileText } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { findIndustry } from "@/lib/hr/industries";
import { getWorkIssues, isClosed, modulesFor, workUrl } from "@/lib/hr/work";

import { useHr } from "./hr-provider";
import { ChangeIndustryButton, IndustryOptions } from "./industry-chooser";

/** The company's own work on the home page, or the question that sets it up. */
export function IndustryHome() {
  const { data, workspace, can } = useHr();
  const industry = findIndustry(workspace.organisation.industry);

  if (!industry) {
    if (!can.admin) return null;
    return (
      <Card>
        <CardHeader>
          <CardTitle>What kind of business are you?</CardTitle>
          <CardDescription>
            Choose one and the whole app changes to suit you. You can switch at any time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <IndustryOptions />
        </CardContent>
      </Card>
    );
  }
  if (!can.viewWork) return null;

  const issues = getWorkIssues(data, industry.value);
  const waiting = data.proposals.filter((proposal) => proposal.status === "sent").length;
  const cards = [
    ...modulesFor(industry.value)
      .filter((module) => !module.offHome && !module.hidden)
      .map((module) => ({
        id: module.id,
        title: module.title,
        icon: module.icon,
        href: workUrl(module.id),
        count: data.industry_records.filter((row) => row.module === module.id && !isClosed(module, row)).length,
        unit: "open",
        problems: new Set(issues.filter((issue) => issue.module.id === module.id).map((issue) => issue.record.id)).size,
      })),
    {
      id: "proposals",
      title: "Proposals",
      icon: FileText,
      href: "/dashboard/hr/proposals",
      count: waiting,
      unit: "waiting",
      problems: 0,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{industry.label}</CardTitle>
        <CardDescription>Your day-to-day work</CardDescription>
        <CardAction className="flex flex-wrap justify-end gap-2">
          {industry.value === "lettings" && (
            <Link className={buttonVariants({ size: "sm" })} href="/dashboard/hr/lettings">
              Open lettings today
            </Link>
          )}
          {can.admin && <ChangeIndustryButton />}
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map(({ id, title, icon: Icon, href, count, unit, problems }) => (
            <Link
              key={id}
              href={href}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-auto min-w-0 flex-col items-start gap-2 p-4 text-left whitespace-normal",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <Icon data-icon="inline-start" />
                <ArrowRight className="text-muted-foreground" data-icon="inline-end" />
              </span>
              <span className="font-medium">{title}</span>
              <span className="text-muted-foreground text-xs font-normal">
                {count} {unit}
                {problems > 0 && <span className="text-destructive"> · {problems} to sort out</span>}
              </span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
