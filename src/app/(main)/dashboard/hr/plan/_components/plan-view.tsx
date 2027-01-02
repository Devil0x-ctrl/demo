"use client";

import { useEffect, useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { CreditCard, Database, ReceiptText } from "lucide-react";
import { z } from "zod";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AI_ANSWERS,
  MONTHLY_PRICE,
  MOST_PEOPLE,
  PAYMENT_LINKS,
  paymentUrl,
  TRIAL_DAYS,
  YEARLY_PRICE,
} from "@/config/pricing";
import { addDays, daysBetween, formatDate, todayKey } from "@/lib/hr/format";
import { fullCopy } from "@/lib/hr/full-copy";
import { isCurrentEmployee } from "@/lib/hr/metrics";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";

const planSchema = z.object({
  status: z.enum(["trial", "active", "ended"]),
  paid_until: z.string().nullable(),
  started_on: z.string(),
  ai_used: z.number(),
  ai_limit: z.number(),
  own_ai: z.boolean(),
});
type Plan = z.infer<typeof planSchema>;

const samplePlan = (today: string): Plan => ({
  status: "trial",
  paid_until: null,
  started_on: addDays(today, -9),
  ai_used: 46,
  ai_limit: AI_ANSWERS,
  own_ai: false,
});

function usePlan(): Plan | "loading" | "failed" {
  const { workspace } = useHr();
  const isDemo = workspace.mode === "demo";
  const organisationId = workspace.organisation.id;
  const [plan, setPlan] = useState<Plan | "loading" | "failed">("loading");
  useEffect(() => {
    if (isDemo) return;
    let isOpen = true;
    void createSupabaseBrowserClient()
      .rpc("my_plan", { target_org: organisationId })
      .then(({ data }) => {
        const read = planSchema.safeParse(data);
        if (isOpen) setPlan(read.success ? read.data : "failed");
      });
    return () => {
      isOpen = false;
    };
  }, [isDemo, organisationId]);
  return isDemo ? samplePlan(todayKey()) : plan;
}

function describe(plan: Plan, today: string): { title: string; detail: string } {
  if (plan.status === "active") {
    return {
      title: "Your plan is paid",
      detail: plan.paid_until ? `Paid up to ${formatDate(plan.paid_until)}.` : "Thank you.",
    };
  }
  if (plan.status === "ended") {
    return { title: "Your plan has ended", detail: "Your records are still here. Pay or contact us to carry on." };
  }
  const left = daysBetween(today, addDays(plan.started_on, TRIAL_DAYS));
  return left > 0
    ? {
        title: `${left} ${left === 1 ? "day" : "days"} left of your free trial`,
        detail: `It ends on ${formatDate(addDays(plan.started_on, TRIAL_DAYS))}. Nothing is taken without you choosing to pay.`,
      }
    : { title: "Your free trial has finished", detail: "Choose how to pay to carry on. Your records are safe." };
}

export function PlanView() {
  const { workspace, data, can } = useHr();
  const { canDownload, downloadExcel } = useDownload();
  const plan = usePlan();
  const [saving, setSaving] = useState(false);
  if (!can.admin) {
    return <EmptyState title="Only owners and administrators see this" description="Ask them about your plan." />;
  }

  const today = todayKey();
  const staff = data.employees.filter((person) => isCurrentEmployee(person, today)).length;
  const isLive = workspace.mode === "live";
  const askForInvoice = "/dashboard/hr/help?topic=billing";
  const choices = [
    { label: `£${MONTHLY_PRICE} a month`, link: PAYMENT_LINKS.monthly },
    { label: `£${YEARLY_PRICE} a year, two months free`, link: PAYMENT_LINKS.yearly },
  ].flatMap(({ label, link }) => (link ? [{ label, href: paymentUrl(link, workspace.organisation.id) }] : []));

  const copyEverything = async () => {
    setSaving(true);
    await downloadExcel(`everything-${today}.xlsx`, fullCopy(data, workspace.organisation.name, today));
    setSaving(false);
  };

  return (
    <>
      <PageHeader
        section="Company / Plan"
        title="Plan & payment"
        description="What you pay, how much of the AI allowance is used, and a copy of your records."
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              £{MONTHLY_PRICE} a month, up to {MOST_PEOPLE} staff
            </CardTitle>
            <CardDescription>Every tool and a login for everyone. Any VAT is extra.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            {plan === "loading" && <Skeleton className="h-10 w-full" />}
            {plan === "failed" && <p>Your plan could not be loaded. Refresh the page to try again.</p>}
            {typeof plan === "object" && (
              <div>
                <p className="font-medium">{describe(plan, today).title}</p>
                <p className="text-muted-foreground">{describe(plan, today).detail}</p>
              </div>
            )}
            <p>
              You have {staff} {staff === 1 ? "person" : "people"} on your staff list.
              {staff > MOST_PEOPLE && " That is more than this price covers, so contact us to agree one."}
            </p>
          </CardContent>
          <CardFooter className="flex-wrap gap-2">
            {isLive &&
              choices.map(({ label, href }) => (
                <a key={href} className={cn(buttonVariants())} href={href} target="_blank" rel="noreferrer">
                  <CreditCard data-icon="inline-start" />
                  {label}
                </a>
              ))}
            <Link
              className={cn(buttonVariants({ variant: isLive && choices.length > 0 ? "outline" : "default" }))}
              href={askForInvoice}
            >
              <ReceiptText data-icon="inline-start" />
              Ask for an invoice
            </Link>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI answers this month</CardTitle>
            <CardDescription>Shared by the whole company. It starts again on the 1st.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {typeof plan === "object" ? (
              <>
                <p>
                  <span className="text-2xl font-semibold tabular-nums">{plan.ai_used}</span> of {plan.ai_limit} used
                </p>
                <Progress
                  aria-label="AI answers used"
                  value={plan.ai_limit > 0 ? Math.min(100, (plan.ai_used / plan.ai_limit) * 100) : 100}
                />
              </>
            ) : (
              <Skeleton className="h-10 w-full" />
            )}
            <p className="text-muted-foreground">
              {typeof plan === "object" && plan.own_ai
                ? "You use your own AI account, so its answers do not count here."
                : "Simple questions about your own records are free and do not count. Connect your own AI account under AI & security for more."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Keep your own copy</CardTitle>
            <CardDescription>
              One Excel file with every list you can see, ready to store somewhere safe.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            It holds private information such as pay and bank details, so keep it locked away. Uploaded files and
            pictures are not in it, and hours and shifts go back 13 months.
          </CardContent>
          <CardFooter>
            <Button variant="outline" disabled={!canDownload || saving} onClick={() => void copyEverything()}>
              <Database data-icon="inline-start" />
              {canDownload ? "Download everything" : "Downloads are switched off"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
