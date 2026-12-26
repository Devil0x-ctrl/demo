import { addDays, formatDate, todayKey } from "./format";
import { calculateInvoice, lineNet } from "./invoice";
import { DEFAULT_TERMS, findTemplate } from "./proposal-templates";
import type { BillingProfile, Customer, IndustryRecord, InvoiceLine, Proposal, ProposalDraft } from "./types";

export const calculateProposal = (draft: Pick<ProposalDraft, "lines" | "vat_treatment">) => {
  const { cis_deduction: _none, ...totals } = calculateInvoice({ ...draft, cis_rate: 0 });
  return totals;
};

export const isExpired = (proposal: Pick<Proposal, "status" | "valid_until">, today = todayKey()) =>
  proposal.status === "sent" && proposal.valid_until < today;

export function describeProposalStatus(proposal: Pick<Proposal, "status" | "valid_until">) {
  if (isExpired(proposal)) return { status: "expired", label: "Expired" };
  const labels = {
    draft: "Draft",
    sent: "Waiting for an answer",
    accepted: "Accepted",
    declined: "Declined",
    withdrawn: "Withdrawn",
  };
  return { status: proposal.status === "accepted" ? "approved" : proposal.status, label: labels[proposal.status] };
}

export function newProposalDraft(
  templateId: string,
  profile: BillingProfile | undefined,
  record?: IndustryRecord,
): ProposalDraft {
  const template = findTemplate(templateId);
  const heading = template.id === "blank" ? "" : template.label;
  const title = record ? `${heading || "Proposal"}: ${record.title}` : heading;
  return {
    customer_id: record?.customer_id ?? "",
    record_id: record?.id ?? null,
    template: template.id,
    title: title.slice(0, 160),
    valid_until: addDays(todayKey(), 30),
    introduction: template.introduction,
    scope: template.scope,
    exclusions: template.exclusions,
    terms: DEFAULT_TERMS,
    vat_treatment: profile?.vat_number ? "standard" : "none",
    lines: [],
  };
}

export function findProposalProblem(
  draft: ProposalDraft,
  profile: BillingProfile | undefined,
  customer: Customer | undefined,
): string | null {
  if (!customer) return "Choose who it is for.";
  if (draft.title.trim().length < 2) return "Give the proposal a title.";
  if (!draft.valid_until) return "Choose how long the price lasts.";
  if (draft.lines.length === 0) return "Add at least one price.";
  if (draft.valid_until < todayKey())
    return `The price ran out on ${formatDate(draft.valid_until)}. Choose a later date.`;
  if (calculateProposal(draft).net <= 0) return "The total must be more than zero.";
  if (!profile) return "Add your business details first.";
  if (draft.vat_treatment !== "none" && !profile.vat_number) return "Add your VAT number before charging VAT.";
  if (draft.vat_treatment === "reverse_charge" && !customer.vat_number) {
    return "The reverse charge needs the customer's VAT number.";
  }
  return null;
}

/** Lines for a stage payment. Each stage is worked out from the running total, so all stages add up exactly. */
export function stageLines(
  proposal: Pick<Proposal, "title" | "lines" | "invoiced_percent">,
  percent: number,
): InvoiceLine[] {
  if (percent === 100) return proposal.lines;
  const groups = new Map<string, { vat_rate: number; is_labour: boolean; pence: number }>();
  for (const line of proposal.lines) {
    const key = `${line.is_labour}-${line.vat_rate}`;
    const group = groups.get(key) ?? { vat_rate: line.vat_rate, is_labour: line.is_labour, pence: 0 };
    group.pence += Math.round(lineNet(line) * 100);
    groups.set(key, group);
  }
  const share = (pence: number, upTo: number) => Math.round((pence * upTo) / 100);
  return [...groups.values()]
    .sort((a, b) => Number(b.is_labour) - Number(a.is_labour) || b.vat_rate - a.vat_rate)
    .map((group) => ({
      description: `${proposal.title}: ${percent}% stage payment, ${group.is_labour ? "labour" : "materials"}`,
      quantity: 1,
      unit_price:
        (share(group.pence, proposal.invoiced_percent + percent) - share(group.pence, proposal.invoiced_percent)) / 100,
      vat_rate: group.vat_rate,
      is_labour: group.is_labour,
    }))
    .filter((line) => line.unit_price > 0);
}
