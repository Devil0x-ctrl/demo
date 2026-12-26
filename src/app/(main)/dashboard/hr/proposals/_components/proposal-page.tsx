"use client";

import Link from "next/link";

import { cn } from "cn";
import { FileText } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { findIndustry } from "@/lib/hr/industries";
import { templatesFor } from "@/lib/hr/proposal-templates";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader } from "../../_components/page-kit";
import { FinalisedProposal } from "./finalised-proposal";
import { ProposalEditor } from "./proposal-editor";

interface ProposalPageProps {
  id: string;
  canEmail: boolean;
  template?: string;
  recordId?: string;
}

export function ProposalPage({ id, canEmail, template, recordId }: Readonly<ProposalPageProps>) {
  const { data, can, workspace } = useHr();
  if (!can.viewWork) {
    return <EmptyState title="Proposals are private" description="Ask an administrator if you need access." />;
  }
  const isNew = id === "new";
  const proposal = data.proposals.find((row) => row.id === id);
  if (!isNew && !proposal) {
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Proposal not found" description="It may have been deleted." />
        <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/proposals">
          Back to proposals
        </Link>
      </div>
    );
  }
  if (proposal && proposal.status !== "draft") return <FinalisedProposal proposal={proposal} canEmail={canEmail} />;
  if (!can.manageWork) {
    return <EmptyState title="You can read proposals, not write them" description="Ask a manager to write this one." />;
  }
  if (proposal) return <ProposalEditor proposal={proposal} />;
  if (template) {
    return <ProposalEditor templateId={template} record={data.industry_records.find((row) => row.id === recordId)} />;
  }

  const industry = findIndustry(workspace.organisation.industry);
  return (
    <>
      <PageHeader
        section="Proposals"
        title="What are you offering?"
        description={`${industry ? `Templates for ${industry.label.toLowerCase()}. ` : ""}You can change every word.`}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {templatesFor(workspace.organisation.industry).map((option) => (
          <Link
            key={option.id}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-auto min-w-0 items-start justify-start gap-3 p-4 text-left whitespace-normal",
            )}
            href={`/dashboard/hr/proposals/new?template=${option.id}`}
          >
            <FileText data-icon="inline-start" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">{option.label}</span>
              <span className="text-muted-foreground text-sm font-normal">{option.description}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
