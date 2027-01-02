"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Copy, Mail, PoundSterling, Send } from "lucide-react";

import { InvoiceDocument } from "@/components/invoice/invoice-document";
import { PrintButton } from "@/components/invoice/print-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { formatDate, formatMoney } from "@/lib/hr/format";
import { describeInvoiceStatus, invoiceBalance } from "@/lib/hr/invoice";
import type { Invoice } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, StatusBadge } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";
import { DesignButton } from "./design-button";
import { LogoButton } from "./logo-button";

function buildMailLink(invoice: Invoice, link: string | null) {
  const { seller, buyer } = invoice;
  const lines = [
    `Hello ${buyer?.contact_name ?? buyer?.name ?? ""},`,
    "",
    `Here is invoice ${invoice.number} from ${seller?.business_name}.`,
    `${formatMoney(invoiceBalance(invoice))} is due by ${formatDate(invoice.due_date)}.`,
    "",
    link ? `View or print it: ${link}` : "The invoice is attached.",
  ];
  const subject = `Invoice ${invoice.number} from ${seller?.business_name}`;
  return `mailto:${encodeURIComponent(buyer?.email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}

export function IssuedInvoice({ invoice, canEmail }: Readonly<{ invoice: Invoice; canEmail: boolean }>) {
  const { workspace, data, invoices, reload } = useHr();
  const canSend = canEmail || data.integrations.some((row) => row.kind === "resend");
  const [sending, setSending] = useState(false);
  const profile = data.billing_profiles.at(0);
  const paper = (
    <InvoiceDocument
      invoice={invoice}
      logo={profile?.logo}
      design={profile?.invoice_design}
      colour={profile?.invoice_colour}
    />
  );
  const balance = invoiceBalance(invoice);
  const isOpen = invoice.status === "issued";
  const email = invoice.buyer?.email;
  const link =
    invoice.public_token && typeof window !== "undefined"
      ? `${window.location.origin}/i/${invoice.public_token}`
      : null;

  const send = async () => {
    setSending(true);
    try {
      const response = await fetch("/api/hr/invoices/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: invoice.id }),
      });
      const result = (await response.json()) as { message?: string; sentTo?: string };
      if (response.ok) {
        toast.add({ type: "success", title: "Invoice sent", description: `Emailed to ${result.sentTo}.` });
        await reload();
      } else {
        toast.add({ type: "error", title: "Invoice not sent", description: result.message });
      }
    } catch {
      toast.add({ type: "error", title: "Invoice not sent", description: "Check your connection and try again." });
    }
    setSending(false);
  };

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.add({ type: "success", title: "Link copied", description: "Anyone with this link can see the invoice." });
    } catch {
      toast.add({ type: "error", title: "Link not copied", description: link });
    }
  };

  return (
    <>
      <PageHeader
        section="Invoices"
        title={invoice.number ?? "Invoice"}
        description={`${invoice.buyer?.name ?? "Customer"} · ${formatMoney(balance)} due by ${formatDate(invoice.due_date)}`}
      >
        <Link className={cn(buttonVariants({ variant: "ghost" }))} href="/dashboard/hr/invoices">
          All invoices
        </Link>
        <LogoButton />
        <DesignButton invoice={invoice} />
        <PrintButton fileName={`Invoice ${invoice.number}`}>{paper}</PrintButton>
      </PageHeader>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 rounded-lg border">{paper}</div>
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Send it</CardTitle>
              <CardDescription>
                {invoice.last_sent_at
                  ? `Last emailed on ${formatDate(invoice.last_sent_at)}.`
                  : (email ?? "This customer has no email address on the invoice.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {isOpen && email && canSend && workspace.mode === "live" && (
                <ConfirmButton
                  label={
                    <>
                      <Send data-icon="inline-start" />
                      {sending ? "Sending…" : "Email from this app"}
                    </>
                  }
                  title={`Email ${invoice.number}?`}
                  description={`It goes to ${email} now, with a private link to the invoice.`}
                  confirmLabel="Send email"
                  buttonProps={{ variant: "default", size: "default", disabled: sending }}
                  onConfirm={send}
                />
              )}
              {isOpen && email && (
                <a className={cn(buttonVariants({ variant: "outline" }))} href={buildMailLink(invoice, link)}>
                  <Mail data-icon="inline-start" />
                  Open in my email app
                </a>
              )}
              {link && (
                <Button variant="outline" onClick={() => void copyLink()}>
                  <Copy data-icon="inline-start" />
                  Copy private link
                </Button>
              )}
              {!link && (
                <p className="text-muted-foreground text-sm">
                  Save the PDF and attach it. Private links work in your own workspace, not in the demo.
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
              <CardDescription>
                <StatusBadge {...describeInvoiceStatus(invoice)} />
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <p>
                {formatMoney(Number(invoice.amount_paid))} paid of {formatMoney(Number(invoice.total))}
              </p>
              {isOpen && (
                <RecordDialog
                  label={
                    <>
                      <PoundSterling data-icon="inline-start" />
                      Record payment
                    </>
                  }
                  title="Record a payment"
                  description={`${formatMoney(balance)} is still due.`}
                  fields={[
                    {
                      name: "amount",
                      label: "Amount received (£)",
                      type: "number",
                      min: 0.01,
                      max: balance,
                      step: 0.01,
                      required: true,
                      wide: true,
                    },
                  ]}
                  initial={{ amount: balance.toFixed(2) }}
                  validate={(values) => {
                    const amount = Number(values.amount);
                    return amount > 0 && amount <= balance ? null : `Enter an amount up to ${formatMoney(balance)}.`;
                  }}
                  onSubmit={async (values) => Boolean(await invoices.recordPayment(invoice.id, Number(values.amount)))}
                />
              )}
              {isOpen && Number(invoice.amount_paid) === 0 && (
                <ConfirmButton
                  label="Cancel invoice"
                  title={`Cancel ${invoice.number}?`}
                  description="It stays in your records marked as cancelled, and its number is not used again. Tell your customer if you already sent it. If you charged VAT, ask your accountant whether you need a credit note."
                  confirmLabel="Cancel invoice"
                  onConfirm={() => invoices.cancel(invoice.id)}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
