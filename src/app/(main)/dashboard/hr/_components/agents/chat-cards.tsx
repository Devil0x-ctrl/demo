"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { WORK_AGENTS, type WorkAgentId } from "@/lib/hr/agents/agents";
import { matchCustomers } from "@/lib/hr/agents/match-customer";
import { addDays, formatDate, formatMoney } from "@/lib/hr/format";
import { calculateInvoice, findInvoiceProblem, newInvoiceDraft } from "@/lib/hr/invoice";
import type { InvoiceDraft } from "@/lib/hr/types";

import { useHr } from "../hr-provider";
import { Proposal } from "../proposal-card";
import { useAgents } from "./use-agents";

const PRIVATE = "This person's login does not cover it. Nothing was changed.";

export interface InvoiceRequest {
  customer: string;
  lines: { description: string; quantity: number; unitPrice: number }[];
  reference?: string;
  dueInDays?: number;
}

/** An invoice made from what someone typed. The customer is found here, so the AI never sees the customer list. */
export function InvoiceProposal({
  request,
  canSave,
  outcome,
  onDone,
  onDismiss,
}: Readonly<{
  request: InvoiceRequest;
  canSave: boolean;
  outcome: string | null;
  onDone: (output: string) => void;
  onDismiss: () => void;
}>) {
  const { data, can, invoices } = useHr();
  const profile = data.billing_profiles[0];
  const matches = matchCustomers(data.customers, request.customer);
  const [chosen, setChosen] = useState("");
  const customer = matches.length === 1 ? matches[0] : data.customers.find((row) => row.id === chosen);

  const start = newInvoiceDraft(profile, customer?.id);
  const draft: InvoiceDraft = {
    ...start,
    due_date: request.dueInDays === undefined ? start.due_date : addDays(start.issue_date, request.dueInDays),
    reference: request.reference?.trim() || null,
    lines: request.lines.map((line) => ({
      description: line.description.trim().slice(0, 300) || "Work done",
      // The database keeps three decimal places for quantities and whole pence for prices.
      quantity: Math.max(0.001, Math.round(line.quantity * 1000) / 1000),
      unit_price: Math.round(line.unitPrice * 100) / 100,
      vat_rate: 20,
      is_labour: true,
    })),
  };
  const totals = calculateInvoice(draft);
  const problem = customer ? findInvoiceProblem(draft, profile, customer) : null;
  const vat = draft.vat_treatment === "standard" ? ` including ${formatMoney(totals.vat)} VAT at 20%` : "";

  if (!can.finance) {
    return (
      <Proposal
        title="Invoices are private"
        lines={["Only owners, administrators and payroll can make one."]}
        confirmLabel="OK"
        outcome={outcome}
        onConfirm={() => onDone(PRIVATE)}
        onDismiss={onDismiss}
      />
    );
  }
  const needsCustomer = !customer && !outcome;
  const link = (href: string, label: string) => (
    <Link className={cn(buttonVariants({ size: "sm" }))} href={href}>
      {label}
    </Link>
  );
  const no = (
    <Button size="sm" variant="outline" onClick={onDismiss}>
      No thanks
    </Button>
  );
  return (
    <Proposal
      title={customer ? `Save a draft invoice for ${customer.name}?` : "Save a draft invoice?"}
      lines={[
        ...draft.lines.map(
          (line, index) => `${index + 1}. ${line.description}: ${line.quantity} × ${formatMoney(line.unit_price)}`,
        ),
        `Total ${formatMoney(totals.total)}${vat}`,
        `Due ${formatDate(draft.due_date)}`,
        ...(problem ? [problem] : []),
      ]}
      blocked={
        needsCustomer ? (
          data.customers.length === 0 || matches.length === 0 ? (
            <>
              <p className="w-full text-sm">{`"${request.customer}" is not one of your customers yet. Add them, then ask again.`}</p>
              {link("/dashboard/hr/customers", "Open customers")}
              {no}
            </>
          ) : (
            <>
              <Field>
                <FieldLabel htmlFor="agent-customer">Which customer do you mean?</FieldLabel>
                <NativeSelect id="agent-customer" value={chosen} onChange={(event) => setChosen(event.target.value)}>
                  <NativeSelectOption value="">Choose</NativeSelectOption>
                  {matches.map((row) => (
                    <NativeSelectOption key={row.id} value={row.id}>
                      {row.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              {no}
            </>
          )
        ) : problem && !outcome ? (
          <>
            {link("/dashboard/hr/invoices", "Open invoices")}
            {no}
          </>
        ) : undefined
      }
      confirmLabel="Save draft"
      outcome={outcome}
      onDismiss={onDismiss}
      onConfirm={async () => {
        if (!canSave) return onDone("This is only a test, so nothing was saved.");
        const saved = await invoices.save(null, draft);
        onDone(
          saved
            ? "Draft invoice saved on the Invoices page. Check it there, then issue it to send."
            : "The invoice could not be saved. Nothing was changed.",
        );
      }}
    />
  );
}

/** Points at the work an agent has ready. The AI is told how many there are and nothing else. */
export function AgentWorkCard({
  agent,
  outcome,
  onDone,
}: Readonly<{ agent: WorkAgentId; outcome: string | null; onDone: (output: string) => void }>) {
  const { state, work } = useAgents();
  const row = work.find((item) => item.agent === agent);
  const { title } = WORK_AGENTS[agent];
  const jobs = row?.jobs ?? [];
  if (!row) {
    return (
      <Proposal
        title={title}
        lines={["Your login does not cover this agent."]}
        confirmLabel="OK"
        outcome={outcome}
        onConfirm={() => onDone(PRIVATE)}
        onDismiss={() => onDone(PRIVATE)}
      />
    );
  }
  return (
    <Proposal
      title={`${title}: ${state === "ready" ? `${jobs.length} ready for you` : "not available right now"}`}
      lines={
        jobs.length > 0
          ? [
              ...jobs.slice(0, 5).map((job) => `${job.title}. ${job.why}`),
              ...(jobs.length > 5 ? [`And ${jobs.length - 5} more.`] : []),
            ]
          : ["There is nothing to do right now."]
      }
      blocked={
        outcome ? undefined : (
          <>
            <Link className={cn(buttonVariants({ size: "sm" }))} href="/dashboard/hr/ai-agents">
              Open AI agents
            </Link>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onDone(`The person has seen the list. There are ${jobs.length}. They can act on the AI agents page.`)
              }
            >
              Carry on chatting
            </Button>
          </>
        )
      }
      confirmLabel="OK"
      outcome={outcome}
      onConfirm={() => undefined}
      onDismiss={() => undefined}
    />
  );
}
