"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { cn } from "cn";
import { Copy, Mail, ReceiptText, Send } from "lucide-react";

import { PrintButton } from "@/components/invoice/print-button";
import { ProposalDocument } from "@/components/proposal/proposal-document";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { formatDate, formatMoney } from "@/lib/hr/format";
import { calculateInvoice } from "@/lib/hr/invoice";
import { describeProposalStatus, isExpired, stageLines } from "@/lib/hr/proposal";
import type { Proposal } from "@/lib/hr/types";
import { workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, StatusBadge } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";

function buildMailLink(proposal: Proposal, link: string | null) {
  const { seller, buyer } = proposal;
  const lines = [
    `Hello ${buyer?.contact_name ?? buyer?.name ?? ""},`,
    "",
    `Here is our proposal: ${proposal.title}.`,
    `The total is ${formatMoney(Number(proposal.total))} and the price is valid until ${formatDate(proposal.valid_until)}.`,
    "",
    link ? `Read it and give your answer here: ${link}` : "The proposal is attached.",
  ];
  const subject = `Proposal ${proposal.number} from ${seller?.business_name}`;
  return `mailto:${encodeURIComponent(buyer?.email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}

export function FinalisedProposal({ proposal, canEmail }: Readonly<{ proposal: Proposal; canEmail: boolean }>) {
  const { workspace, data, can, proposals, reload } = useHr();
  const canSend = canEmail || data.integrations.some((row) => row.kind === "resend");
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const isOpen = proposal.status === "sent";
  const expired = isExpired(proposal);
  const email = proposal.buyer?.email;
  const left = 100 - proposal.invoiced_percent;
  const linked = data.industry_records.find((row) => row.id === proposal.record_id);
  const link =
    proposal.public_token && typeof window !== "undefined"
      ? `${window.location.origin}/p/${proposal.public_token}`
      : null;

  const send = async () => {
    setSending(true);
    try {
      const response = await fetch("/api/hr/proposals/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId: proposal.id }),
      });
      const result = (await response.json()) as { message?: string; sentTo?: string };
      if (response.ok) {
        toast.add({ type: "success", title: "Proposal sent", description: `Emailed to ${result.sentTo}.` });
        await reload();
      } else {
        toast.add({ type: "error", title: "Proposal not sent", description: result.message });
      }
    } catch {
      toast.add({ type: "error", title: "Proposal not sent", description: "Check your connection and try again." });
    }
    setSending(false);
  };

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.add({
        type: "success",
        title: "Link copied",
        description: "Anyone with this link can read and answer it.",
      });
    } catch {
      toast.add({ type: "error", title: "Link not copied", description: link });
    }
  };

  return (
    <>
      <PageHeader
        section={`Proposals / ${proposal.number}`}
        title={proposal.title}
        description={`${proposal.buyer?.name ?? "Customer"} · ${formatMoney(Number(proposal.total))}`}
      >
        <Link className={cn(buttonVariants({ variant: "ghost" }))} href="/dashboard/hr/proposals">
          All proposals
        </Link>
        {linked && (
          <Link className={cn(buttonVariants({ variant: "outline" }))} href={workUrl(linked.module, linked.id)}>
            Open {linked.title}
          </Link>
        )}
        <PrintButton fileName={`Proposal ${proposal.number}`}>
          <ProposalDocument proposal={proposal} />
        </PrintButton>
      </PageHeader>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 rounded-lg border">
          <ProposalDocument proposal={proposal} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Answer</CardTitle>
              <CardDescription>
                <StatusBadge {...describeProposalStatus(proposal)} />
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {proposal.responded_by && (
                <p className="text-sm">
                  {proposal.responded_by} on {formatDate(proposal.responded_at)}
                </p>
              )}
              {expired && <p className="text-sm">The price has run out. Write a new proposal, or record a late yes.</p>}
              {isOpen && can.manageWork && (
                <>
                  <RecordDialog
                    label="Record their answer"
                    title="What did they say?"
                    description="Use this when they answer by phone or in person."
                    chooser={{
                      name: "outcome",
                      label: "What did they say?",
                      options: [
                        { value: "accepted", label: "Yes", description: "They want to go ahead" },
                        { value: "declined", label: "No", description: "They do not want it" },
                      ],
                    }}
                    fields={[
                      {
                        name: "outcome",
                        label: "Answer",
                        type: "select",
                        required: true,
                        options: [
                          { value: "accepted", label: "Yes, go ahead" },
                          { value: "declined", label: "No thank you" },
                        ],
                      },
                      { name: "responder", label: "Who told you?", required: true },
                    ]}
                    validate={(values) => (values.responder.length < 2 ? "Enter who gave the answer." : null)}
                    onSubmit={async (values) =>
                      Boolean(
                        await proposals.close(
                          proposal.id,
                          values.outcome === "accepted" ? "accepted" : "declined",
                          values.responder,
                        ),
                      )
                    }
                  />
                  <ConfirmButton
                    label="Withdraw it"
                    title="Withdraw this proposal?"
                    description="Your customer can no longer accept it. It stays in your records."
                    confirmLabel="Withdraw"
                    onConfirm={() => proposals.close(proposal.id, "withdrawn", "")}
                  />
                </>
              )}
            </CardContent>
          </Card>

          {isOpen && !expired && (
            <Card>
              <CardHeader>
                <CardTitle>Send it</CardTitle>
                <CardDescription>
                  {proposal.last_sent_at
                    ? `Last emailed on ${formatDate(proposal.last_sent_at)}.`
                    : (email ?? "This customer has no email address on the proposal.")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {email && canSend && can.manageWork && workspace.mode === "live" && (
                  <ConfirmButton
                    label={
                      <>
                        <Send data-icon="inline-start" />
                        {sending ? "Sending…" : "Email from this app"}
                      </>
                    }
                    title={`Email ${proposal.number}?`}
                    description={`It goes to ${email} now, with a private link where they can say yes or no.`}
                    confirmLabel="Send email"
                    buttonProps={{ variant: "default", size: "default", disabled: sending }}
                    onConfirm={send}
                  />
                )}
                {email && (
                  <a className={cn(buttonVariants({ variant: "outline" }))} href={buildMailLink(proposal, link)}>
                    <Mail data-icon="inline-start" />
                    Open in my email app
                  </a>
                )}
                {link ? (
                  <Button variant="outline" onClick={() => void copyLink()}>
                    <Copy data-icon="inline-start" />
                    Copy private link
                  </Button>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Save the PDF and attach it. Online answers work in your own workspace, not in the demo.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {proposal.status === "accepted" && (
            <Card>
              <CardHeader>
                <CardTitle>Get paid</CardTitle>
                <CardDescription>{proposal.invoiced_percent}% invoiced so far</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {left === 0 && <p className="text-sm">Everything has been invoiced.</p>}
                {left > 0 && !can.finance && <p className="text-sm">Ask an owner or payroll to create the invoice.</p>}
                {left > 0 && can.finance && (
                  <RecordDialog
                    label={
                      <>
                        <ReceiptText data-icon="inline-start" />
                        Create invoice
                      </>
                    }
                    title="How much do you want to invoice?"
                    description="Invoice it all, or part for a deposit or stage payment. You can check the draft first."
                    fields={[
                      {
                        name: "percent",
                        label: "Percentage of the price",
                        type: "number",
                        min: 1,
                        max: left,
                        step: 1,
                        required: true,
                        wide: true,
                        help: `${left}% is left to invoice.`,
                      },
                    ]}
                    initial={{ percent: left }}
                    submitLabel="Create draft"
                    note={(values) => {
                      const percent = Number(values.percent);
                      if (!Number.isInteger(percent) || percent < 1 || percent > left) return null;
                      const { net, total } = calculateInvoice({
                        lines: stageLines(proposal, percent),
                        vat_treatment: proposal.vat_treatment,
                        cis_rate: 0,
                      });
                      return `The invoice will be ${formatMoney(total)}${total === net ? "" : ` including VAT`}.`;
                    }}
                    validate={(values) => {
                      const percent = Number(values.percent);
                      return Number.isInteger(percent) && percent >= 1 && percent <= left
                        ? null
                        : `Enter a whole number from 1 to ${left}.`;
                    }}
                    onSubmit={async (values) => {
                      const invoice = await proposals.invoice(proposal.id, Number(values.percent));
                      if (invoice) router.push(`/dashboard/hr/invoices/${invoice.id}`);
                      return Boolean(invoice);
                    }}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
