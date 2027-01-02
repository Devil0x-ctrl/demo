"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import { UserPlus } from "lucide-react";

import { InvoiceDocument } from "@/components/invoice/invoice-document";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { addDays } from "@/lib/hr/format";
import { findIndustry } from "@/lib/hr/industries";
import {
  CIS_RATES,
  calculateInvoice,
  type EditableLine,
  findInvoiceProblem,
  newInvoiceDraft,
  parseLine,
  toEditableLine,
  VAT_TREATMENTS,
} from "@/lib/hr/invoice";
import type { Invoice, InvoiceDraft, VatTreatment } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { PageHeader } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { BillingDetailsButton, CustomerButton } from "./billing-forms";
import { DesignButton } from "./design-button";
import { isLine, LineEditor } from "./line-editor";
import { LogoButton } from "./logo-button";

const CIS_LABELS: Record<number, string> = {
  0: "None",
  20: "20%, registered subcontractor",
  30: "30%, not registered",
};

interface InvoiceStart {
  customer_id: string | null;
  charge: { description: string; amount: number } | null;
}

export function InvoiceEditor({ invoice, start }: Readonly<{ invoice?: Invoice; start?: InvoiceStart }>) {
  const { workspace, data, invoices } = useHr();
  const router = useRouter();
  const profile = data.billing_profiles.at(0);
  const [draft, setDraft] = useState<InvoiceDraft>(() => invoice ?? newInvoiceDraft(profile, start?.customer_id ?? ""));
  const [lines, setLines] = useState<EditableLine[]>(() =>
    invoice
      ? invoice.lines.map((line) => toEditableLine(line))
      : [
          start?.charge
            ? {
                ...toEditableLine(),
                description: start.charge.description.slice(0, 300),
                unit_price: start.charge.amount.toFixed(2),
              }
            : toEditableLine(),
        ],
  );
  const [showProblems, setShowProblems] = useState(false);
  const [busy, setBusy] = useState(false);

  const customer = data.customers.find((row) => row.id === draft.customer_id);
  const parsed = lines.map(parseLine);
  const complete: InvoiceDraft = {
    customer_id: draft.customer_id,
    issue_date: draft.issue_date,
    supply_date: draft.supply_date,
    due_date: draft.due_date,
    reference: draft.reference?.trim() || null,
    notes: draft.notes?.trim() || null,
    // Without a VAT number, no VAT can be charged.
    vat_treatment: profile?.vat_number ? draft.vat_treatment : "none",
    cis_rate: draft.cis_rate,
    lines: parsed.filter(isLine),
  };
  const linesValid = parsed.every(isLine) && lines.length > 0;
  const datesValid = Boolean(draft.issue_date && draft.supply_date && draft.due_date);
  const usesConstructionRules =
    findIndustry(workspace.organisation.industry)?.usesCis ||
    draft.cis_rate > 0 ||
    draft.vat_treatment === "reverse_charge";

  let saveProblem: string | null = null;
  if (!customer) saveProblem = "Choose a customer.";
  else if (!datesValid) saveProblem = "Fill in all three dates.";
  else if (draft.due_date < draft.issue_date) saveProblem = "The due date is before the invoice date.";
  else if (!linesValid) saveProblem = "Finish or remove the highlighted lines.";
  const issueProblem = saveProblem ?? findInvoiceProblem(complete, profile, customer);

  const change = (changes: Partial<InvoiceDraft>) => setDraft((previous) => ({ ...previous, ...changes }));
  const save = async (message?: string | null) => {
    setShowProblems(true);
    if (saveProblem) return null;
    setBusy(true);
    const saved = await invoices.save(invoice?.id ?? null, complete, message);
    setBusy(false);
    if (saved && !invoice) router.replace(`/dashboard/hr/invoices/${saved.id}`);
    return saved;
  };

  const issue = async () => {
    const saved = await save(null);
    if (!saved) return;
    setBusy(true);
    await invoices.issue(saved.id);
    setBusy(false);
  };

  return (
    <>
      <PageHeader
        section="Invoices / Draft"
        title={invoice ? "Edit draft invoice" : "New invoice"}
        description="Totals update as you type. The invoice gets its number when you issue it."
      >
        <Button variant="outline" disabled={busy} onClick={() => void save()}>
          Save draft
        </Button>
        {issueProblem ? (
          <Button disabled={busy} onClick={() => setShowProblems(true)}>
            Issue invoice
          </Button>
        ) : (
          <ConfirmButton
            label="Issue invoice"
            title="Issue this invoice?"
            description="It gets the next invoice number and can no longer be edited. You can send it straight after."
            confirmLabel="Issue invoice"
            buttonProps={{ variant: "default", size: "default", disabled: busy }}
            onConfirm={issue}
          />
        )}
      </PageHeader>

      {!profile && (
        <Alert>
          <AlertTitle>Add your own details first</AlertTitle>
          <AlertDescription className="pt-3 sm:pt-0">
            Your name, address and bank details fill in here.
          </AlertDescription>
          <AlertAction>
            <BillingDetailsButton label="Add details" buttonProps={{ size: "sm" }} />
          </AlertAction>
        </Alert>
      )}
      {showProblems && issueProblem && <FieldError>{issueProblem}</FieldError>}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field className="sm:col-span-2" data-invalid={showProblems && !customer}>
                  <FieldLabel htmlFor="invoice-customer">Customer</FieldLabel>
                  <div className="flex flex-wrap gap-2">
                    <NativeSelect
                      id="invoice-customer"
                      className="min-w-48 flex-1"
                      value={draft.customer_id}
                      aria-invalid={showProblems && !customer}
                      onChange={(event) => change({ customer_id: event.target.value })}
                    >
                      <NativeSelectOption value="">Choose a customer</NativeSelectOption>
                      {data.customers.map((row) => (
                        <NativeSelectOption key={row.id} value={row.id}>
                          {row.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                    <CustomerButton
                      label={
                        <>
                          <UserPlus data-icon="inline-start" />
                          New customer
                        </>
                      }
                      buttonProps={{ variant: "outline" }}
                      onSaved={(saved) => change({ customer_id: saved.id })}
                    />
                  </div>
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoice-issue">Invoice date</FieldLabel>
                  <Input
                    id="invoice-issue"
                    type="date"
                    value={draft.issue_date}
                    onChange={(event) => {
                      const issue_date = event.target.value;
                      change({
                        issue_date,
                        ...(issue_date ? { due_date: addDays(issue_date, profile?.payment_terms_days ?? 30) } : {}),
                      });
                    }}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoice-due">Due date</FieldLabel>
                  <Input
                    id="invoice-due"
                    type="date"
                    min={draft.issue_date}
                    value={draft.due_date}
                    onChange={(event) => change({ due_date: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoice-supply">Work or delivery date</FieldLabel>
                  <Input
                    id="invoice-supply"
                    type="date"
                    value={draft.supply_date}
                    onChange={(event) => change({ supply_date: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="invoice-reference">Customer's reference</FieldLabel>
                  <Input
                    id="invoice-reference"
                    maxLength={100}
                    placeholder="Optional, e.g. PO-1182"
                    value={draft.reference ?? ""}
                    onChange={(event) => change({ reference: event.target.value })}
                  />
                </Field>
                {profile?.vat_number && (
                  <Field>
                    <FieldLabel htmlFor="invoice-vat">VAT</FieldLabel>
                    <NativeSelect
                      id="invoice-vat"
                      value={draft.vat_treatment}
                      onChange={(event) => change({ vat_treatment: event.target.value as VatTreatment })}
                    >
                      <NativeSelectOption value="standard">{VAT_TREATMENTS.standard}</NativeSelectOption>
                      {usesConstructionRules && (
                        <NativeSelectOption value="reverse_charge">{VAT_TREATMENTS.reverse_charge}</NativeSelectOption>
                      )}
                    </NativeSelect>
                    {draft.vat_treatment === "reverse_charge" && (
                      <FieldDescription>
                        For building work sold to a VAT-registered business that sells it on. The customer pays the VAT
                        to HMRC.
                      </FieldDescription>
                    )}
                  </Field>
                )}
                {usesConstructionRules && (
                  <Field>
                    <FieldLabel htmlFor="invoice-cis">CIS deduction</FieldLabel>
                    <NativeSelect
                      id="invoice-cis"
                      value={String(draft.cis_rate)}
                      onChange={(event) => change({ cis_rate: Number(event.target.value) })}
                    >
                      {CIS_RATES.map((rate) => (
                        <NativeSelectOption key={rate} value={String(rate)}>
                          {CIS_LABELS[rate]}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                    <FieldDescription>Taken from labour only, not materials or VAT.</FieldDescription>
                  </Field>
                )}
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>What are you charging for?</CardTitle>
              <CardDescription>Enter prices before VAT.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <LineEditor
                lines={lines}
                onChange={setLines}
                showProblems={showProblems}
                showVat={complete.vat_treatment !== "none"}
                showLabour={draft.cis_rate > 0}
              />
              <Field>
                <FieldLabel htmlFor="invoice-notes">Note to customer</FieldLabel>
                <Textarea
                  id="invoice-notes"
                  maxLength={1000}
                  value={draft.notes ?? ""}
                  onChange={(event) => change({ notes: event.target.value })}
                />
              </Field>
            </CardContent>
          </Card>
        </div>

        <Card className="min-w-0 xl:sticky xl:top-16">
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>What your customer will see.</CardDescription>
            <CardAction className="flex flex-wrap justify-end gap-2">
              <LogoButton size="sm" />
              <DesignButton size="sm" />
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border">
              <InvoiceDocument
                logo={profile?.logo}
                design={profile?.invoice_design}
                colour={profile?.invoice_colour}
                invoice={{
                  ...complete,
                  ...calculateInvoice(complete),
                  number: null,
                  status: "draft",
                  amount_paid: 0,
                  seller: profile ?? null,
                  buyer: customer ?? null,
                }}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
