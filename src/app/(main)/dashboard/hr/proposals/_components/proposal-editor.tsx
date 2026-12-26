"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import { Calculator, UserPlus } from "lucide-react";

import { ProposalDocument } from "@/components/proposal/proposal-document";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { findIndustry } from "@/lib/hr/industries";
import { type EditableLine, parseLine, toEditableLine, VAT_TREATMENTS } from "@/lib/hr/invoice";
import { calculateProposal, findProposalProblem, newProposalDraft } from "@/lib/hr/proposal";
import { findTemplate, startingAnswers } from "@/lib/hr/proposal-templates";
import type { IndustryRecord, Proposal, ProposalDraft, VatTreatment } from "@/lib/hr/types";
import { findModule } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { PageHeader } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { BillingDetailsButton, CustomerButton } from "../../invoices/_components/billing-forms";
import { isLine, LineEditor } from "../../invoices/_components/line-editor";

const toList = (value: string) =>
  value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);

/** Work that has not reached the proposal stage yet. */
const EARLY_STAGES = ["enquiry", "new", "contacted"];

interface ProposalEditorProps {
  proposal?: Proposal;
  templateId?: string;
  record?: IndustryRecord;
}

export function ProposalEditor({ proposal, templateId = "blank", record }: Readonly<ProposalEditorProps>) {
  const { workspace, data, can, proposals, update } = useHr();
  const router = useRouter();
  const profile = data.billing_profiles.at(0);
  const parent = data.industry_records.find((row) => row.id === record?.parent_id);
  const [draft, setDraft] = useState<ProposalDraft>(() => {
    if (proposal) return proposal;
    const start = newProposalDraft(templateId, profile, record);
    return { ...start, customer_id: start.customer_id || (parent?.customer_id ?? "") };
  });
  const [scope, setScope] = useState(draft.scope.join("\n"));
  const [exclusions, setExclusions] = useState(draft.exclusions.join("\n"));
  const [lines, setLines] = useState<EditableLine[]>(() =>
    proposal
      ? proposal.lines.map((line) => toEditableLine(line))
      : [{ ...toEditableLine(), vat_rate: String(findTemplate(templateId).vatRate ?? 20) }],
  );
  const template = findTemplate(draft.template);
  const linked = data.industry_records.find((row) => row.id === draft.record_id);
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    template.price ? startingAnswers(template.price, linked?.data) : {},
  );
  const [showProblems, setShowProblems] = useState(false);
  const [busy, setBusy] = useState(false);

  const customer = data.customers.find((row) => row.id === draft.customer_id);
  const parsed = lines.map(parseLine);
  const complete: ProposalDraft = {
    customer_id: draft.customer_id,
    record_id: draft.record_id,
    template: draft.template,
    title: draft.title.trim(),
    valid_until: draft.valid_until,
    introduction: draft.introduction.trim(),
    scope: toList(scope),
    exclusions: toList(exclusions),
    terms: draft.terms.trim(),
    vat_treatment: profile?.vat_number ? draft.vat_treatment : "none",
    lines: parsed.filter(isLine),
  };
  const usesConstructionRules =
    findIndustry(workspace.organisation.industry)?.usesCis || draft.vat_treatment === "reverse_charge";

  let saveProblem: string | null = null;
  if (!customer) saveProblem = "Choose who it is for.";
  else if (complete.title.length < 2) saveProblem = "Give the proposal a title.";
  else if (!draft.valid_until) saveProblem = "Choose how long the price lasts.";
  else if (!parsed.every(isLine)) saveProblem = "Finish or remove the highlighted prices.";
  else if ([...complete.scope, ...complete.exclusions].some((item) => item.length > 300)) {
    saveProblem = "Keep each line of the lists under 300 characters.";
  } else if (complete.scope.length > 40 || complete.exclusions.length > 40) {
    saveProblem = "Keep each list to 40 lines or fewer.";
  }
  const finalProblem = saveProblem ?? findProposalProblem(complete, profile, customer);

  const change = (changes: Partial<ProposalDraft>) => setDraft((previous) => ({ ...previous, ...changes }));

  const numbers = Object.fromEntries(
    (template.price?.questions ?? []).map(({ name }) => [name, Number(answers[name] || Number.NaN)]),
  );
  const canPrice = (template.price?.questions ?? []).every(
    ({ name, max }) => numbers[name] > 0 && numbers[name] <= (max ?? 100_000_000),
  );
  const applyPrice = () => {
    const built = template.price?.build(numbers, template.vatRate ?? 20) ?? [];
    if (built.length > 0) setLines(built.map((line) => toEditableLine(line)));
  };

  const save = async () => {
    setShowProblems(true);
    if (saveProblem) return null;
    setBusy(true);
    const saved = await proposals.save(proposal?.id ?? null, complete);
    setBusy(false);
    if (saved && !proposal) router.replace(`/dashboard/hr/proposals/${saved.id}`);
    return saved;
  };

  const finalise = async () => {
    const saved = await save();
    if (!saved) return;
    setBusy(true);
    const finalised = await proposals.finalise(saved.id);
    // The linked project or enquiry moves on by itself.
    if (finalised && linked && EARLY_STAGES.includes(linked.status)) {
      const quoted = findModule(linked.module)?.statuses.some((status) => status.value === "quoted");
      if (quoted) await update("industry_records", linked.id, { status: "quoted" });
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader
        section="Proposals / Draft"
        title={
          proposal
            ? "Edit proposal"
            : `New proposal: ${template.id === "blank" ? "blank" : template.label.toLowerCase()}`
        }
        description="The wording is ready to use. Change anything, add your price, then finalise it."
      >
        <Button variant="outline" disabled={busy} onClick={() => void save()}>
          Save draft
        </Button>
        {finalProblem ? (
          <Button disabled={busy} onClick={() => setShowProblems(true)}>
            Finalise
          </Button>
        ) : (
          <ConfirmButton
            label="Finalise"
            title="Finalise this proposal?"
            description="It gets a number and can no longer be edited. You choose how to send it on the next screen."
            confirmLabel="Finalise"
            buttonProps={{ variant: "default", size: "default", disabled: busy }}
            onConfirm={finalise}
          />
        )}
      </PageHeader>

      {showProblems && finalProblem && <FieldError>{finalProblem}</FieldError>}
      {!profile && (
        <Alert>
          <AlertTitle>Your business details are missing</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {can.finance
              ? "Add your name and address once. They fill in every proposal and invoice."
              : "Ask an owner to add them on the Invoices page."}
            {can.finance && <BillingDetailsButton label="Add details" buttonProps={{ size: "sm" }} />}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>1. Who is it for?</CardTitle>
              {linked && <CardDescription>Linked to {linked.title}</CardDescription>}
            </CardHeader>
            <CardContent>
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field className="sm:col-span-2" data-invalid={showProblems && !customer}>
                  <FieldLabel htmlFor="proposal-customer">Customer</FieldLabel>
                  <div className="flex flex-wrap gap-2">
                    <NativeSelect
                      id="proposal-customer"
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
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="proposal-title">Title</FieldLabel>
                  <Input
                    id="proposal-title"
                    maxLength={160}
                    value={draft.title}
                    onChange={(event) => change({ title: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="proposal-valid">Price valid until</FieldLabel>
                  <Input
                    id="proposal-valid"
                    type="date"
                    value={draft.valid_until}
                    onChange={(event) => change({ valid_until: event.target.value })}
                  />
                </Field>
                {profile?.vat_number && (
                  <Field>
                    <FieldLabel htmlFor="proposal-vat">VAT</FieldLabel>
                    <NativeSelect
                      id="proposal-vat"
                      value={draft.vat_treatment}
                      onChange={(event) => change({ vat_treatment: event.target.value as VatTreatment })}
                    >
                      <NativeSelectOption value="standard">{VAT_TREATMENTS.standard}</NativeSelectOption>
                      {usesConstructionRules && (
                        <NativeSelectOption value="reverse_charge">{VAT_TREATMENTS.reverse_charge}</NativeSelectOption>
                      )}
                    </NativeSelect>
                  </Field>
                )}
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. What will you do?</CardTitle>
              <CardDescription>One item on each line.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="proposal-intro">Introduction</FieldLabel>
                  <Textarea
                    id="proposal-intro"
                    maxLength={3000}
                    value={draft.introduction}
                    onChange={(event) => change({ introduction: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="proposal-scope">Included</FieldLabel>
                  <Textarea
                    id="proposal-scope"
                    rows={7}
                    value={scope}
                    onChange={(event) => setScope(event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="proposal-exclusions">Not included</FieldLabel>
                  <Textarea
                    id="proposal-exclusions"
                    rows={4}
                    value={exclusions}
                    onChange={(event) => setExclusions(event.target.value)}
                  />
                  <FieldDescription>Being clear here avoids arguments later.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="proposal-terms">Terms</FieldLabel>
                  <Textarea
                    id="proposal-terms"
                    maxLength={3000}
                    value={draft.terms}
                    onChange={(event) => change({ terms: event.target.value })}
                  />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>3. What will it cost?</CardTitle>
              <CardDescription>Enter prices before VAT.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {template.price && (
                <div className="bg-muted flex flex-col gap-3 rounded-lg p-3">
                  <p className="font-medium">Work out the price for me</p>
                  <FieldGroup className="grid gap-3 sm:grid-cols-2">
                    {template.price.questions.map((question) => (
                      <Field key={question.name}>
                        <FieldLabel htmlFor={`price-${question.name}`}>{question.label}</FieldLabel>
                        <Input
                          id={`price-${question.name}`}
                          type="number"
                          min={0}
                          max={question.max}
                          step="any"
                          className="bg-background"
                          value={answers[question.name] ?? ""}
                          onChange={(event) => setAnswers({ ...answers, [question.name]: event.target.value })}
                        />
                      </Field>
                    ))}
                  </FieldGroup>
                  <Button className="self-start" variant="outline" disabled={!canPrice} onClick={applyPrice}>
                    <Calculator data-icon="inline-start" />
                    Fill in the prices
                  </Button>
                </div>
              )}
              {template.vatNote && complete.vat_treatment !== "none" && (
                <Alert>
                  <AlertTitle>Check the VAT rate</AlertTitle>
                  <AlertDescription>
                    <p>
                      {template.vatNote}{" "}
                      <a
                        className="underline underline-offset-4"
                        href="https://www.gov.uk/vat-builders"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Official guide
                      </a>
                    </p>
                  </AlertDescription>
                </Alert>
              )}
              <LineEditor
                lines={lines}
                onChange={setLines}
                showProblems={showProblems}
                showVat={complete.vat_treatment !== "none"}
                showLabour={Boolean(usesConstructionRules)}
              />
            </CardContent>
          </Card>
        </div>

        <Card className="min-w-0 xl:sticky xl:top-16">
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>What your customer will see.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border">
              <ProposalDocument
                proposal={{
                  ...complete,
                  ...calculateProposal(complete),
                  number: null,
                  status: "draft",
                  seller: profile ?? null,
                  buyer: customer ?? null,
                  sent_at: null,
                  responded_at: null,
                  responded_by: null,
                }}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
