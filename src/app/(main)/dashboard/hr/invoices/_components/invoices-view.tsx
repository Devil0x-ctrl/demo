"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Bot, Building2, Download, Plus, ReceiptText, UserPlus } from "lucide-react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toast";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import { describeInvoiceStatus, invoiceBalance, isOverdue } from "@/lib/hr/invoice";
import type { Invoice } from "@/lib/hr/types";
import { toCisRows, toXeroRows } from "@/lib/hr/xero";

import { useAgents } from "../../_components/agents/use-agents";
import { useHr } from "../../_components/hr-provider";
import {
  EmptyState,
  PageHeader,
  RecordTable,
  RowActions,
  StatGrid,
  StatusBadge,
  TwoLine,
} from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { useDownload } from "../../_components/use-download";
import { BillingDetailsButton, CustomerButton } from "./billing-forms";
import { DesignButton } from "./design-button";
import { LogoButton } from "./logo-button";

const FILTERS = {
  all: "All invoices",
  draft: "Drafts",
  unpaid: "Awaiting payment",
  overdue: "Overdue",
  paid: "Paid",
  void: "Cancelled",
} as const;
type Filter = keyof typeof FILTERS;

const matches = (invoice: Invoice, filter: Filter) => {
  if (filter === "all") return true;
  if (filter === "unpaid") return invoice.status === "issued";
  if (filter === "overdue") return isOverdue(invoice);
  return invoice.status === filter;
};

export function InvoicesView() {
  const { data, can, remove } = useHr();
  const { canDownload, download, downloadExcel } = useDownload();
  const [filter, setFilter] = useState<Filter>("all");
  const today = todayKey();
  const { work } = useAgents();
  const reminders =
    work.find((row) => row.agent === "invoices")?.jobs.filter((job) => job.type === "email").length ?? 0;

  if (!can.finance) {
    return (
      <EmptyState title="Invoices are private" description="Only owners, administrators and payroll can open them." />
    );
  }

  const customerName = (invoice: Invoice) =>
    invoice.buyer?.name ?? data.customers.find((customer) => customer.id === invoice.customer_id)?.name ?? "—";
  const sorted = [...data.invoices].sort(
    (a, b) =>
      Number(b.status === "draft") - Number(a.status === "draft") ||
      b.issue_date.localeCompare(a.issue_date) ||
      (b.number ?? "").localeCompare(a.number ?? ""),
  );
  const owed = (rows: Invoice[]) => formatMoney(rows.reduce((sum, row) => sum + invoiceBalance(row), 0));
  const unpaid = data.invoices.filter((invoice) => invoice.status === "issued");
  const overdue = unpaid.filter((invoice) => isOverdue(invoice));
  const issuedThisYear = data.invoices.filter(
    (invoice) => ["issued", "paid"].includes(invoice.status) && invoice.issue_date.startsWith(today.slice(0, 4)),
  );

  const exportInvoices = () =>
    void download(`invoices-${today}.csv`, [
      ["Number", "Status", "Customer", "Invoice date", "Due date", "Net", "VAT", "CIS deduction", "Total", "Paid"],
      ...sorted
        .filter((invoice) => invoice.status !== "draft")
        .map((invoice) => [
          invoice.number,
          invoice.status,
          customerName(invoice),
          invoice.issue_date,
          invoice.due_date,
          Number(invoice.net),
          Number(invoice.vat),
          Number(invoice.cis_deduction),
          Number(invoice.total),
          Number(invoice.amount_paid),
        ]),
    ]);

  const withCis = data.invoices.filter(
    (invoice) => ["issued", "paid"].includes(invoice.status) && Number(invoice.cis_deduction) > 0,
  );
  const exportToXero = () => {
    void download(`xero-invoices-${today}.csv`, toXeroRows(data));
    if (withCis.length === 0) return;
    const rates = [...new Set(withCis.map((invoice) => Number(invoice.cis_rate)))];
    toast.add({
      type: "info",
      title: "Switch CIS on in Xero before you import",
      description:
        rates.length > 1
          ? `Labour goes to Xero's own CIS account, 210, and Xero takes the deduction off. Xero uses one rate, but your invoices use ${rates.join("% and ")}%, so check them against the CIS summary.`
          : `Labour goes to Xero's own CIS account, 210, and Xero takes ${rates[0]}% off. Set the same rate in Xero, then check the totals against the CIS summary.`,
    });
  };

  return (
    <>
      <PageHeader
        section="Money in / Invoices"
        title="Invoices"
        description="Create an invoice, send it to your customer and see who still owes you."
      >
        <BillingDetailsButton
          label={
            <>
              <Building2 data-icon="inline-start" />
              My details
            </>
          }
          buttonProps={{ variant: "outline" }}
        />
        <LogoButton />
        <DesignButton />
        {canDownload && data.invoices.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download data-icon="inline-start" />
              Export
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportInvoices}>Spreadsheet</DropdownMenuItem>
              <DropdownMenuItem onClick={exportToXero}>Xero import file</DropdownMenuItem>
              {withCis.length > 0 && (
                <DropdownMenuItem
                  onClick={() =>
                    void downloadExcel(`cis-summary-${today}.xlsx`, [{ name: "CIS taken off", rows: toCisRows(data) }])
                  }
                >
                  CIS summary for your accountant
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Link className={cn(buttonVariants())} href="/dashboard/hr/invoices/new">
          <Plus data-icon="inline-start" />
          New invoice
        </Link>
      </PageHeader>

      {data.billing_profiles.length === 0 && (
        <Alert>
          <ReceiptText />
          <AlertTitle>Start with your own details</AlertTitle>
          <AlertDescription className="pt-3 sm:pt-0">
            Add your business name, address and bank details once. Every invoice then fills itself in.
          </AlertDescription>
          <AlertAction>
            <BillingDetailsButton label="Add details" buttonProps={{ size: "sm" }} />
          </AlertAction>
        </Alert>
      )}

      {reminders > 0 && (
        <Alert>
          <Bot />
          <AlertTitle>
            Your invoice agent has {reminders} {reminders === 1 ? "email" : "emails"} ready
          </AlertTitle>
          <AlertDescription>Read each one, change it if you like, then send it.</AlertDescription>
          <AlertAction>
            <Link className={cn(buttonVariants({ size: "sm", variant: "outline" }))} href="/dashboard/hr/ai-agents">
              Open
            </Link>
          </AlertAction>
        </Alert>
      )}
      <StatGrid
        stats={[
          { label: "Owed to you", value: owed(unpaid), note: `${unpaid.length} unpaid` },
          { label: "Overdue", value: owed(overdue), note: `${overdue.length} late` },
          {
            label: `Invoiced in ${today.slice(0, 4)}`,
            value: formatMoney(issuedThisYear.reduce((sum, row) => sum + Number(row.net), 0)),
            note: "Before VAT",
          },
          { label: "Drafts", value: data.invoices.filter((row) => row.status === "draft").length },
        ]}
      />

      <RecordTable
        title="All invoices"
        rows={sorted.filter((invoice) => matches(invoice, filter))}
        emptyTitle="No invoices here"
        emptyDescription="Choose New invoice to create one."
        searchText={(row) => `${row.number ?? "draft"} ${customerName(row)} ${row.reference ?? ""}`}
        toolbar={
          <NativeSelect
            aria-label="Filter invoices"
            value={filter}
            onChange={(event) => setFilter(event.target.value as Filter)}
          >
            {Object.entries(FILTERS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        }
        columns={[
          {
            header: "Invoice",
            cell: (row) => <TwoLine primary={row.number ?? "Draft"} secondary={customerName(row)} />,
          },
          { header: "Date", cell: (row) => formatDate(row.issue_date) },
          { header: "Due", cell: (row) => formatDate(row.due_date) },
          { header: "Total", align: "right", cell: (row) => formatMoney(Number(row.total)) },
          { header: "Status", cell: (row) => <StatusBadge {...describeInvoiceStatus(row)} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <Link
                  className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                  href={`/dashboard/hr/invoices/${row.id}`}
                >
                  {row.status === "draft" ? "Edit" : "Open"}
                </Link>
                {row.status === "draft" && (
                  <ConfirmButton
                    label="Delete"
                    title="Delete this draft?"
                    description="It has no invoice number yet, so nothing else is affected."
                    confirmLabel="Delete draft"
                    onConfirm={() => remove("invoices", row.id, "Draft deleted")}
                  />
                )}
              </RowActions>
            ),
          },
        ]}
      />

      <RecordTable
        title="Customers"
        rows={[...data.customers].sort((a, b) => a.name.localeCompare(b.name))}
        emptyTitle="No customers yet"
        emptyDescription="Add a customer here, or while you write an invoice."
        searchText={(row) => `${row.name} ${row.contact_name ?? ""} ${row.email ?? ""}`}
        toolbar={
          <CustomerButton
            label={
              <>
                <UserPlus data-icon="inline-start" />
                Add customer
              </>
            }
            buttonProps={{ variant: "outline" }}
          />
        }
        columns={[
          { header: "Customer", cell: (row) => <TwoLine primary={row.name} secondary={row.contact_name} /> },
          { header: "Email", cell: (row) => row.email ?? "Not set" },
          {
            header: "Owes you",
            align: "right",
            cell: (row) => owed(unpaid.filter((invoice) => invoice.customer_id === row.id)),
          },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <CustomerButton label="Edit" customer={row} buttonProps={{ size: "sm", variant: "ghost" }} />
                {!data.invoices.some((invoice) => invoice.customer_id === row.id) && (
                  <ConfirmButton
                    label="Delete"
                    title={`Delete ${row.name}?`}
                    description="This customer has no invoices. This cannot be undone."
                    confirmLabel="Delete customer"
                    onConfirm={() => remove("customers", row.id, "Customer deleted")}
                  />
                )}
              </RowActions>
            ),
          },
        ]}
      />
    </>
  );
}
