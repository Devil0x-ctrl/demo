"use client";

import { UserPlus } from "lucide-react";

import { formatMoney, formatMoneyWhole } from "@/lib/hr/format";
import { invoiceBalance } from "@/lib/hr/invoice";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, StatGrid, TwoLine } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { CustomerButton } from "../../invoices/_components/billing-forms";
import { CompanyLookupButton } from "./company-lookup";

export function CustomersView() {
  const { data, can, remove } = useHr();
  if (!can.viewWork) {
    return <EmptyState title="Customers are private" description="Ask an administrator if you need access." />;
  }

  const countFor = (rows: { customer_id: string | null }[], id: string) =>
    rows.filter((row) => row.customer_id === id).length;
  const owes = (id: string) =>
    data.invoices
      .filter((invoice) => invoice.customer_id === id && invoice.status === "issued")
      .reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const isLinked = (id: string) =>
    [data.industry_records, data.proposals, data.invoices].some((rows) => countFor(rows, id) > 0);

  return (
    <>
      <PageHeader
        section="Your work"
        title="Customers"
        description="Everyone you work for: clients, landlords, funders and buyers. Add them once and use them everywhere."
      >
        <CompanyLookupButton />
        <CustomerButton
          label={
            <>
              <UserPlus data-icon="inline-start" />
              Add customer
            </>
          }
        />
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Customers", value: data.customers.length },
          {
            label: "With a proposal waiting",
            value: new Set(data.proposals.filter((row) => row.status === "sent").map((row) => row.customer_id)).size,
          },
          ...(can.finance
            ? [
                {
                  label: "Owed to you",
                  value: formatMoneyWhole(data.customers.reduce((sum, row) => sum + owes(row.id), 0)),
                },
              ]
            : []),
        ]}
      />
      <RecordTable
        title="All customers"
        rows={[...data.customers].sort((a, b) => a.name.localeCompare(b.name))}
        emptyTitle="No customers yet"
        emptyDescription="Choose Add customer to start."
        searchText={(row) => `${row.name} ${row.contact_name ?? ""} ${row.email ?? ""}`}
        columns={[
          { header: "Customer", cell: (row) => <TwoLine primary={row.name} secondary={row.contact_name} /> },
          { header: "Email", cell: (row) => row.email ?? "Not set" },
          { header: "Work", align: "right", cell: (row) => countFor(data.industry_records, row.id) },
          { header: "Proposals", align: "right", cell: (row) => countFor(data.proposals, row.id) },
          ...(can.finance
            ? [
                {
                  header: "Owes you",
                  align: "right" as const,
                  cell: (row: { id: string }) => formatMoney(owes(row.id)),
                },
              ]
            : []),
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <CustomerButton label="Edit" customer={row} buttonProps={{ size: "sm", variant: "outline" }} />
                {can.finance && !isLinked(row.id) && (
                  <ConfirmButton
                    label="Delete"
                    title={`Delete ${row.name}?`}
                    description="Nothing is linked to this customer. This cannot be undone."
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
