import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { PrintButton } from "@/components/invoice/print-button";
import { ProposalDocument } from "@/components/proposal/proposal-document";
import { ProposalResponse } from "@/components/proposal/proposal-response";
import { isExpired } from "@/lib/hr/proposal";
import type { PublicProposal } from "@/lib/hr/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Proposal",
  description: "Read and answer your proposal.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function describeState(proposal: PublicProposal) {
  if (isExpired(proposal)) return "This price has run out. Ask for an updated proposal.";
  if (proposal.status === "accepted") return "This proposal has been accepted. Thank you.";
  if (proposal.status === "declined") return "This proposal has been declined.";
  if (proposal.status === "withdrawn") return "This proposal has been withdrawn.";
  return null;
}

/** Opened by customers without an account. The long random link is the key. */
export default async function PublicProposalPage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  if (!isSupabaseConfigured() || !/^[0-9a-f]{64}$/.test(token)) notFound();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_proposal", { token });
  if (error) throw new Error("This proposal could not be loaded.");
  if (!data) notFound();
  const proposal = data as PublicProposal;
  const state = describeState(proposal);
  const business = proposal.seller?.business_name ?? "the business";

  return (
    <main className="bg-muted min-h-dvh p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold">Proposal from {business}</h1>
          <PrintButton fileName={`Proposal ${proposal.number}`}>
            <ProposalDocument proposal={proposal} />
          </PrintButton>
        </div>
        {state && (
          <p role="status" className="bg-background rounded-lg border p-4 font-medium">
            {state}
          </p>
        )}
        <ProposalDocument proposal={proposal} />
        {!state && <ProposalResponse token={token} business={business} />}
      </div>
    </main>
  );
}
