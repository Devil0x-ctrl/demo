import type { Metadata } from "next";

import { ProposalPage } from "../_components/proposal-page";

export const metadata: Metadata = { title: "Proposal" };

export default async function Page({ params, searchParams }: PageProps<"/dashboard/hr/proposals/[id]">) {
  const [{ id }, { template, record }] = await Promise.all([params, searchParams]);
  const canEmail = Boolean(process.env.RESEND_API_KEY?.trim() && process.env.INVOICE_FROM_EMAIL?.trim());
  return (
    <ProposalPage
      key={`${id}-${template}-${record}`}
      id={id}
      canEmail={canEmail}
      template={typeof template === "string" ? template : undefined}
      recordId={typeof record === "string" ? record : undefined}
    />
  );
}
