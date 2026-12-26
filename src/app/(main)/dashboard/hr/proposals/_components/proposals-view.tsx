"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Plus } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatMoney, formatMoneyWhole } from "@/lib/hr/format";
import { describeProposalStatus, isExpired } from "@/lib/hr/proposal";
import type { Proposal } from "@/lib/hr/types";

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

const FILTERS = {
  all: "All",
  draft: "Drafts",
  waiting: "Waiting for an answer",
  accepted: "Accepted",
  closed: "Declined or expired",
} as const;
type Filter = keyof typeof FILTERS;

function matches(proposal: Proposal, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "waiting") return proposal.status === "sent" && !isExpired(proposal);
  if (filter === "closed") return ["declined", "withdrawn"].includes(proposal.status) || isExpired(proposal);
  return proposal.status === filter;
}

export function ProposalsView() {
  const { data, can, remove } = useHr();
  const [filter, setFilter] = useState<Filter>("all");
  if (!can.viewWork) {
    return <EmptyState title="Proposals are private" description="Ask an administrator if you need access." />;
  }

  const customerName = (row: Proposal) =>
    row.buyer?.name ?? data.customers.find((customer) => customer.id === row.customer_id)?.name ?? "—";
  const waiting = data.proposals.filter((row) => matches(row, "waiting"));
  const accepted = data.proposals.filter((row) => row.status === "accepted");
  const answered = accepted.length + data.proposals.filter((row) => row.status === "declined").length;
  const total = (rows: Proposal[]) => formatMoneyWhole(rows.reduce((sum, row) => sum + Number(row.net), 0));

  return (
    <>
      <PageHeader
        section="Win work"
        title="Proposals"
        description="Send a clear price and let your customer say yes online."
      >
        {can.manageWork && (
          <Link className={cn(buttonVariants())} href="/dashboard/hr/proposals/new">
            <Plus data-icon="inline-start" />
            New proposal
          </Link>
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Waiting for an answer", value: total(waiting), note: `${waiting.length} sent, before VAT` },
          { label: "Accepted", value: total(accepted), note: `${accepted.length} won, before VAT` },
          {
            label: "Success rate",
            value: answered > 0 ? `${Math.round((accepted.length / answered) * 100)}%` : "—",
            note: "Accepted out of all answers",
          },
          {
            label: "Ready to invoice",
            value: accepted.filter((row) => row.invoiced_percent < 100).length,
            note: "Accepted, not fully invoiced",
          },
        ]}
      />
      <RecordTable
        title="All proposals"
        rows={data.proposals.filter((row) => matches(row, filter))}
        emptyTitle="No proposals here"
        emptyDescription="Choose New proposal and pick a template to start."
        searchText={(row) => `${row.number ?? "draft"} ${row.title} ${customerName(row)}`}
        toolbar={
          <div className="flex flex-wrap gap-2">
            {(Object.keys(FILTERS) as Filter[]).map((value) => (
              <Button
                key={value}
                size="sm"
                variant={filter === value ? "secondary" : "ghost"}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {FILTERS[value]}
              </Button>
            ))}
          </div>
        }
        columns={[
          { header: "Proposal", cell: (row) => <TwoLine primary={row.title} secondary={row.number ?? "Draft"} /> },
          { header: "For", cell: customerName },
          { header: "Total", align: "right", cell: (row) => formatMoney(Number(row.total)) },
          { header: "Valid until", cell: (row) => formatDate(row.valid_until) },
          { header: "Status", cell: (row) => <StatusBadge {...describeProposalStatus(row)} /> },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <Link
                  className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                  href={`/dashboard/hr/proposals/${row.id}`}
                >
                  {row.status === "draft" && can.manageWork ? "Edit" : "Open"}
                </Link>
                {row.status === "draft" && can.manageWork && (
                  <ConfirmButton
                    label="Delete"
                    title="Delete this draft?"
                    description="It has not been sent to anyone."
                    confirmLabel="Delete draft"
                    onConfirm={() => remove("proposals", row.id, "Draft deleted")}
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
