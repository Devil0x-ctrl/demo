"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { findModule } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState } from "../../_components/page-kit";
import { InvoiceEditor } from "./invoice-editor";
import { IssuedInvoice } from "./issued-invoice";

export function InvoicePage({ id, canEmail }: Readonly<{ id: string; canEmail: boolean }>) {
  const { data, can } = useHr();
  const recordId = useSearchParams().get("record");
  if (!can.finance) {
    return (
      <EmptyState title="Invoices are private" description="Only owners, administrators and payroll can open them." />
    );
  }
  if (id === "new") {
    const record = data.industry_records.find((row) => row.id === recordId);
    if (!record) return <InvoiceEditor />;
    // Work linked to a client account is billed to that client.
    const parent = data.industry_records.find((row) => row.id === record.parent_id);
    return (
      <InvoiceEditor
        start={{
          customer_id: record.customer_id ?? parent?.customer_id ?? null,
          charge: findModule(record.module)?.charge?.(record) ?? null,
        }}
      />
    );
  }

  const invoice = data.invoices.find((row) => row.id === id);
  if (!invoice) {
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Invoice not found" description="It may have been deleted." />
        <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/invoices">
          Back to invoices
        </Link>
      </div>
    );
  }
  return invoice.status === "draft" ? (
    <InvoiceEditor invoice={invoice} />
  ) : (
    <IssuedInvoice invoice={invoice} canEmail={canEmail} />
  );
}
