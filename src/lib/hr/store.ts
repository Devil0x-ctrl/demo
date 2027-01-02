import type { SupabaseClient } from "@supabase/supabase-js";

import type { DemoProgress } from "../demo/tour";
import { createDemoData, DEMO_WORKSPACE } from "./demo-data";
import { DEMO_SURVEY_ANSWERS } from "./demo-people";
import { addResults, type ImportResult, mergeDonations, NO_RESULT } from "./donations/merge";
import type { DonationInput } from "./donations/read";
import { toClaim } from "./donations/summary";
import { addDays, todayKey } from "./format";
import { calculateInvoice, findInvoiceProblem, formatInvoiceNumber } from "./invoice";
import { calculateProposal, findProposalProblem, stageLines } from "./proposal";
import { type SurveyAnswer, summariseSurvey } from "./survey";
import {
  type BillingProfile,
  emptyHrData,
  HR_TABLES,
  type HrData,
  type HrTable,
  type HrTables,
  type IndustryRecord,
  type Invoice,
  type InvoiceDraft,
  type NewRow,
  type Organisation,
  type Proposal,
  type ProposalDraft,
  type Survey,
  type SurveyResults,
} from "./types";

export interface HrStore {
  load(): Promise<HrData>;
  insert<K extends HrTable>(table: K, rows: NewRow<K>[]): Promise<HrTables[K][]>;
  update<K extends HrTable>(table: K, id: string, changes: Partial<NewRow<K>>): Promise<HrTables[K]>;
  remove(table: HrTable, id: string): Promise<void>;
  /** Company details saved in this browser. The live store returns none, because the server already sent them. */
  savedOrganisation(): Partial<Organisation>;
  updateOrganisation(changes: OrganisationChanges): Promise<void>;
  /** Writes only the fields a person may set. Totals come back worked out. */
  saveInvoiceDraft(id: string | null, draft: InvoiceDraft): Promise<Invoice>;
  issueInvoice(id: string): Promise<Invoice>;
  recordInvoicePayment(id: string, amount: number): Promise<Invoice>;
  voidInvoice(id: string): Promise<Invoice>;
  saveProposalDraft(id: string | null, draft: ProposalDraft): Promise<Proposal>;
  /** Gives the proposal its number and locks it. */
  finaliseProposal(id: string): Promise<Proposal>;
  closeProposal(id: string, outcome: ProposalOutcome, responder: string): Promise<Proposal>;
  /** Creates a draft invoice for part or all of an accepted proposal. */
  invoiceProposal(id: string, percent: number): Promise<Invoice>;
  /** Saves each gift once. Gifts already here are only changed when money was given back. */
  importDonations(donations: DonationInput[]): Promise<ImportResult>;
  /** Returns how many were marked. */
  markGiftAidClaimed(ids: string[]): Promise<number>;
  surveys: SurveyStore;
}

export interface SurveyStore {
  setStatus(id: string, status: "open" | "closed"): Promise<Survey>;
  submit(id: string, scores: number[], comment: string): Promise<void>;
  results(id: string): Promise<SurveyResults>;
}

export type ProposalOutcome = "accepted" | "declined" | "withdrawn";

export type OrganisationChanges = Partial<Omit<Organisation, "id">>;

const DEMO_KEY = "hr-workspace-demo-v10";
/** Samples saved before the lettings examples were rebuilt. They are cleared, not converted. */
const OLD_DEMO_KEY = "hr-workspace-demo-v9";
const DEMO_ORGANISATION_KEY = "hr-workspace-demo-organisation-v2";
const DEMO_SURVEY_KEY = "hr-workspace-demo-survey-v1";
/** Messages and photos from the private pages for tenants, landlords and tradespeople. */
export const DEMO_PORTAL_KEY = "hr-workspace-demo-portal-v1";
/** What the AI agents were told and what they did, in the sample workspace. */
export const DEMO_AGENTS_KEY = "hr-workspace-demo-agents-v1";
const DEMO_PROGRESS_KEY = "hr-workspace-demo-progress-v1";
const PAGE_SIZE = 1000;
const PART_DAYS = 100;
const LONG_LIST_PARTS = 4;
/** The most the database takes in one go. */
const IMPORT_SIZE = 500;

/** Reads every permitted row. Shifts and timesheets cover the last 13 months. */
export async function loadHrData(
  supabase: SupabaseClient,
  organisationId: string,
  tables: readonly HrTable[] = HR_TABLES,
): Promise<HrData> {
  const since = addDays(todayKey(), -400);
  const loadRows = async (table: HrTable, dates?: { column: string; from: string; before?: string }) => {
    const rows: { id: string }[] = [];
    for (;;) {
      let query = supabase.from(table).select("*").eq("organisation_id", organisationId);
      if (dates) query = query.gte(dates.column, dates.from);
      if (dates?.before) query = query.lt(dates.column, dates.before);
      // Carrying on from the last row keeps page 50 as quick as page 1, and never skips or repeats one.
      const last = rows.at(-1);
      if (last) query = query.gt("id", last.id);
      const { data, error } = await query.order("id").limit(PAGE_SIZE);
      if (error) throw new Error(`Could not load ${table.replaceAll("_", " ")}: ${error.message}`);
      rows.push(...data);
      if (data.length < PAGE_SIZE) return rows;
    }
  };
  const loadTable = async (table: HrTable) => {
    const column = { shifts: "starts_at", timesheets: "work_date" }[table as string];
    if (!column) return [table, await loadRows(table)] as const;
    // The two long lists are read in parts side by side. The last part has no end, so nothing ahead is missed.
    const parts = Array.from({ length: LONG_LIST_PARTS }, (_, index) => ({
      column,
      from: addDays(since, index * PART_DAYS),
      before: index === LONG_LIST_PARTS - 1 ? undefined : addDays(since, (index + 1) * PART_DAYS),
    }));
    return [table, (await Promise.all(parts.map((part) => loadRows(table, part)))).flat()] as const;
  };
  return { ...emptyHrData(), ...Object.fromEntries(await Promise.all(tables.map(loadTable))) };
}

function friendlyError(error: { code?: string; message: string }): Error {
  // Checks written into the database already explain themselves.
  if (["22023", "54000"].includes(error.code ?? "")) return new Error(`${error.message}.`);
  // The app is newer than the database: an update file has not been run yet.
  if (["PGRST202", "PGRST204"].includes(error.code ?? ""))
    return new Error("This part of the app is not available yet. We are still setting it up.");
  if (error.code === "23514") return new Error("One of the values is not valid. Check the form and try again.");
  if (error.code === "42501") return new Error("You do not have permission to make this change.");
  if (error.code === "23505") return new Error("A record with these details already exists.");
  if (error.code === "23503") return new Error("This record is linked to other records and cannot be changed.");
  if (error.code === "PGRST116") return new Error("You do not have permission to make this change.");
  return new Error(error.message);
}

export function createLiveStore(supabase: SupabaseClient, organisationId: string): HrStore {
  const runAction = async <T>(action: string, values: Record<string, unknown>) => {
    const { data, error } = await supabase.rpc(action, values);
    if (error) throw friendlyError(error);
    return data as T;
  };

  return {
    async load() {
      const [data, seller] = await Promise.all([
        loadHrData(supabase, organisationId),
        // Managers write proposals too, so they get the business details without the bank details.
        runAction<Partial<BillingProfile> | null>("get_seller_details", { target_org: organisationId }),
      ]);
      if (data.billing_profiles.length > 0 || !seller) return data;
      const profile = {
        bank_account_name: null,
        sort_code: null,
        account_number: null,
        footer_note: null,
        invoice_prefix: "INV-",
        next_invoice_number: 1,
        ...seller,
      } as BillingProfile;
      return { ...data, billing_profiles: [profile] };
    },
    async insert<K extends HrTable>(table: K, rows: NewRow<K>[]) {
      const { data, error } = await supabase
        .from(table)
        .insert(rows.map((row) => ({ ...row, organisation_id: organisationId })))
        .select();
      if (error) throw friendlyError(error);
      return data as HrTables[K][];
    },
    async update<K extends HrTable>(table: K, id: string, changes: Partial<NewRow<K>>) {
      const { data, error } = await supabase
        .from(table)
        .update({ ...changes } as Record<string, unknown>)
        .eq("organisation_id", organisationId)
        .eq("id", id)
        .select()
        .single();
      if (error) throw friendlyError(error);
      return data as HrTables[K];
    },
    async remove(table, id) {
      const { data, error } = await supabase
        .from(table)
        .delete()
        .eq("organisation_id", organisationId)
        .eq("id", id)
        .select("id");
      if (error) throw friendlyError(error);
      if (data.length === 0) throw new Error("You do not have permission to delete this record.");
    },
    savedOrganisation: () => ({}),
    async updateOrganisation(changes) {
      const { data, error } = await supabase
        .from("organisations")
        .update({ ...changes, updated_at: new Date().toISOString() })
        .eq("id", organisationId)
        .select("id");
      if (error) throw friendlyError(error);
      if (data.length === 0) throw new Error("You do not have permission to make this change.");
    },
    async saveInvoiceDraft(id, draft) {
      const values: Record<string, unknown> = { ...draft };
      const invoices = supabase.from("invoices");
      const query = id
        ? invoices.update(values).eq("organisation_id", organisationId).eq("id", id)
        : invoices.insert({ ...values, organisation_id: organisationId });
      const { data, error } = await query.select().single();
      if (error) throw friendlyError(error);
      return data as Invoice;
    },
    issueInvoice: (id) => runAction<Invoice>("issue_invoice", { target_invoice: id }),
    recordInvoicePayment: (id, amount) => runAction<Invoice>("record_invoice_payment", { target_invoice: id, amount }),
    voidInvoice: (id) => runAction<Invoice>("void_invoice", { target_invoice: id }),
    async importDonations(donations) {
      let total = NO_RESULT;
      for (let from = 0; from < donations.length; from += IMPORT_SIZE) {
        const batch = donations.slice(from, from + IMPORT_SIZE);
        total = addResults(
          total,
          await runAction<ImportResult>("import_donations", { target_org: organisationId, donations: batch }),
        );
      }
      return total;
    },
    markGiftAidClaimed: (ids) =>
      runAction<number>("mark_gift_aid_claimed", { target_org: organisationId, target_records: ids }),
    surveys: {
      setStatus: (id, status) => runAction<Survey>("set_survey_status", { target_survey: id, new_status: status }),
      submit: (id, scores, comment) => runAction<void>("submit_survey", { target_survey: id, scores, comment }),
      results: (id) => runAction<SurveyResults>("survey_results", { target_survey: id }),
    },
    async saveProposalDraft(id, draft) {
      const values: Record<string, unknown> = { ...draft };
      const proposals = supabase.from("proposals");
      const query = id
        ? proposals.update(values).eq("organisation_id", organisationId).eq("id", id)
        : proposals.insert({ ...values, organisation_id: organisationId });
      const { data, error } = await query.select().single();
      if (error) throw friendlyError(error);
      return data as Proposal;
    },
    finaliseProposal: (id) => runAction<Proposal>("send_proposal", { target_proposal: id }),
    closeProposal: (id, outcome, responder) =>
      runAction<Proposal>("close_proposal", { target_proposal: id, outcome, responder }),
    invoiceProposal: (id, percent) => runAction<Invoice>("invoice_proposal", { target_proposal: id, percent }),
  };
}

function readDemo(): HrData {
  try {
    const saved = localStorage.getItem(DEMO_KEY);
    if (saved) return { ...createDemoData(), ...(JSON.parse(saved) as Partial<HrData>) };
    // Notes, answers and ticked tasks belong to the sample they were made in.
    if (localStorage.getItem(OLD_DEMO_KEY)) {
      for (const key of [OLD_DEMO_KEY, DEMO_PORTAL_KEY, DEMO_SURVEY_KEY, DEMO_PROGRESS_KEY])
        localStorage.removeItem(key);
    }
  } catch {
    // Unreadable demo data is replaced with a fresh sample.
  }
  return createDemoData();
}

/** The company name the visitor is using in the demo. */
export function readDemoCompany(): string {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_ORGANISATION_KEY) ?? "{}") as Partial<Organisation>;
    return saved.name ?? DEMO_WORKSPACE.organisation.name;
  } catch {
    return DEMO_WORKSPACE.organisation.name;
  }
}

function readSurveyAnswers(): SurveyAnswer[] {
  try {
    return JSON.parse(localStorage.getItem(DEMO_SURVEY_KEY) ?? "[]") as SurveyAnswer[];
  } catch {
    return [];
  }
}

function writeDemo(data: HrData) {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
  } catch {
    // Browsers can block storage. The demo then lasts until the page is reloaded.
  }
}

export function resetDemo() {
  try {
    localStorage.removeItem(DEMO_KEY);
    localStorage.removeItem(DEMO_PORTAL_KEY);
    localStorage.removeItem(DEMO_AGENTS_KEY);
    localStorage.removeItem(DEMO_ORGANISATION_KEY);
    localStorage.removeItem(DEMO_SURVEY_KEY);
    localStorage.removeItem(DEMO_PROGRESS_KEY);
  } catch {
    // Nothing was stored.
  }
}

const EMPTY_PROGRESS: DemoProgress = { visited: [], touched: [] };

export function readDemoProgress(): DemoProgress {
  try {
    return {
      ...EMPTY_PROGRESS,
      ...(JSON.parse(localStorage.getItem(DEMO_PROGRESS_KEY) ?? "{}") as Partial<DemoProgress>),
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function addDemoProgress(kind: keyof DemoProgress, added: string[]): DemoProgress {
  const progress = readDemoProgress();
  const next = { ...progress, [kind]: [...new Set([...progress[kind], ...added])] };
  try {
    localStorage.setItem(DEMO_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Browsers can block storage. Ticks then last until the page is reloaded.
  }
  return next;
}

/** Every record that is new or different. Changed rows are always new objects, so comparing them is enough. */
function findChanges(before: HrData, after: HrData): string[] {
  return HR_TABLES.flatMap((table) => {
    if (before[table] === after[table]) return [];
    const known = new Set<unknown>(before[table]);
    return (after[table] as { id: string }[]).filter((row) => !known.has(row)).map((row) => `${table}:${row.id}`);
  });
}

export function createDemoStore(userId: string): HrStore {
  let data: HrData | null = null;
  const current = () => {
    data ??= readDemo();
    return data;
  };
  const save = (next: HrData) => {
    addDemoProgress("touched", findChanges(current(), next));
    data = next;
    writeDemo(next);
  };
  const changeInvoice = (id: string, change: (invoice: Invoice) => Partial<Invoice>): Invoice => {
    const existing = current().invoices.find((invoice) => invoice.id === id);
    if (!existing) throw new Error("This invoice no longer exists.");
    const updated = { ...existing, ...change(existing) };
    save({ ...current(), invoices: current().invoices.map((invoice) => (invoice.id === id ? updated : invoice)) });
    return updated;
  };

  const changeProposal = (id: string, change: (proposal: Proposal) => Partial<Proposal>): Proposal => {
    const existing = current().proposals.find((proposal) => proposal.id === id);
    if (!existing) throw new Error("This proposal no longer exists.");
    const updated = { ...existing, ...change(existing) };
    save({ ...current(), proposals: current().proposals.map((row) => (row.id === id ? updated : row)) });
    return updated;
  };

  return {
    load: async () => current(),
    async insert<K extends HrTable>(table: K, rows: NewRow<K>[]) {
      const created = rows.map((row) => ({
        created_at: new Date().toISOString(),
        ...row,
        id: crypto.randomUUID(),
      })) as unknown as HrTables[K][];
      save({ ...current(), [table]: [...created, ...current()[table]] });
      return created;
    },
    async update<K extends HrTable>(table: K, id: string, changes: Partial<NewRow<K>>) {
      const rows = current()[table] as HrTables[K][];
      const existing = rows.find((row) => row.id === id);
      if (!existing) throw new Error("This record no longer exists.");
      const updated = { ...existing, ...changes } as HrTables[K];
      save({ ...current(), [table]: rows.map((row) => (row.id === id ? updated : row)) });
      return updated;
    },
    async remove(table, id) {
      const { invoices, proposals, industry_records: records } = current();
      const isLinked =
        (table === "customers" && [...invoices, ...proposals, ...records].some((row) => row.customer_id === id)) ||
        [...records, ...current().people_records, ...current().finance_records].some((row) => row.parent_id === id);
      if (isLinked) throw new Error("This record is linked to other records and cannot be deleted.");
      if (table === "industry_records") {
        save({
          ...current(),
          proposals: proposals.map((row) => (row.record_id === id ? { ...row, record_id: null } : row)),
        });
      }
      save({ ...current(), [table]: (current()[table] as { id: string }[]).filter((row) => row.id !== id) });
    },
    async importDonations(donations) {
      const { records, result } = mergeDonations(current().industry_records, donations, () => crypto.randomUUID());
      save({ ...current(), industry_records: records });
      return result;
    },
    async markGiftAidClaimed(ids) {
      const chosen = new Set(ids);
      const isReady = (row: IndustryRecord) =>
        chosen.has(row.id) && row.module === "donations" && toClaim(row) && Boolean(row.data.declaration_on);
      const count = current().industry_records.filter(isReady).length;
      save({
        ...current(),
        industry_records: current().industry_records.map((row) => (isReady(row) ? { ...row, status: "claimed" } : row)),
      });
      return count;
    },
    savedOrganisation() {
      try {
        return JSON.parse(localStorage.getItem(DEMO_ORGANISATION_KEY) ?? "{}") as Partial<Organisation>;
      } catch {
        return {};
      }
    },
    async updateOrganisation(changes) {
      try {
        const saved = JSON.parse(localStorage.getItem(DEMO_ORGANISATION_KEY) ?? "{}") as Partial<Organisation>;
        localStorage.setItem(DEMO_ORGANISATION_KEY, JSON.stringify({ ...saved, ...changes }));
      } catch {
        // Browsers can block storage. The change then lasts until the page is reloaded.
      }
    },
    // The sample workspace follows the same rules the database applies to real invoices.
    async saveInvoiceDraft(id, draft) {
      if (id) {
        return changeInvoice(id, (invoice) => {
          if (invoice.status !== "draft") throw new Error("An issued invoice cannot be changed.");
          return { ...draft, ...calculateInvoice(draft) };
        });
      }
      const created: Invoice = {
        ...draft,
        ...calculateInvoice(draft),
        id: crypto.randomUUID(),
        number: null,
        status: "draft",
        amount_paid: 0,
        seller: null,
        buyer: null,
        public_token: null,
        last_sent_at: null,
      };
      save({ ...current(), invoices: [created, ...current().invoices] });
      return created;
    },
    async issueInvoice(id) {
      const profile = current().billing_profiles.at(0);
      const issued = changeInvoice(id, (invoice) => {
        if (invoice.status !== "draft") throw new Error("This invoice has already been issued.");
        const customer = current().customers.find((row) => row.id === invoice.customer_id);
        const problem = findInvoiceProblem(invoice, profile, customer);
        if (problem || !profile || !customer) throw new Error(problem ?? "Choose a customer.");
        const {
          id: _profile,
          logo: _logo,
          invoice_design: _design,
          invoice_colour: _colour,
          payment_terms_days: _terms,
          invoice_prefix: prefix,
          next_invoice_number: next,
          next_proposal_number: _nextProposal,
          ...seller
        } = profile;
        const { id: _customer, ...buyer } = customer;
        return { status: "issued", number: formatInvoiceNumber(prefix, next), seller, buyer };
      });
      save({
        ...current(),
        billing_profiles: current().billing_profiles.map((row) => ({
          ...row,
          next_invoice_number: row.next_invoice_number + 1,
        })),
      });
      return issued;
    },
    async recordInvoicePayment(id, amount) {
      return changeInvoice(id, (invoice) => {
        const paid = Math.round((invoice.amount_paid + amount) * 100) / 100;
        if (invoice.status !== "issued" || !(amount > 0) || paid > invoice.total) {
          throw new Error("Enter an amount up to the balance due.");
        }
        return { amount_paid: paid, status: paid === invoice.total ? "paid" : "issued" };
      });
    },
    async voidInvoice(id) {
      return changeInvoice(id, (invoice) => {
        if (invoice.status !== "issued" || invoice.amount_paid > 0) {
          throw new Error("Only an unpaid invoice can be cancelled.");
        }
        return { status: "void" };
      });
    },
    surveys: {
      async setStatus(id, status) {
        const survey = current().surveys.find((row) => row.id === id);
        if (!survey) throw new Error("This survey no longer exists.");
        if (status === "open" && survey.closes_on < todayKey()) throw new Error("Choose a closing date in the future.");
        const updated = { ...survey, status };
        save({ ...current(), surveys: current().surveys.map((row) => (row.id === id ? updated : row)) });
        return updated;
      },
      async submit(id, scores, comment) {
        if (current().survey_participation.some((row) => row.id === `${id}:${userId}`)) {
          throw new Error("You have already answered this survey.");
        }
        try {
          localStorage.setItem(
            DEMO_SURVEY_KEY,
            JSON.stringify([...readSurveyAnswers(), { survey_id: id, scores, comment }]),
          );
        } catch {
          // Browsers can block storage. The answer then lasts until the page is reloaded.
        }
        save({
          ...current(),
          survey_participation: [...current().survey_participation, { id: `${id}:${userId}`, survey_id: id }],
        });
      },
      async results(id) {
        const survey = current().surveys.find((row) => row.id === id);
        const answers = [...DEMO_SURVEY_ANSWERS, ...readSurveyAnswers()].filter((row) => row.survey_id === id);
        return summariseSurvey(answers, survey?.status === "closed");
      },
    },
    async saveProposalDraft(id, draft) {
      if (id) {
        return changeProposal(id, (proposal) => {
          if (proposal.status !== "draft") throw new Error("A finalised proposal cannot be changed.");
          return { ...draft, ...calculateProposal(draft) };
        });
      }
      const created: Proposal = {
        ...draft,
        ...calculateProposal(draft),
        id: crypto.randomUUID(),
        number: null,
        status: "draft",
        invoiced_percent: 0,
        seller: null,
        buyer: null,
        public_token: null,
        sent_at: null,
        last_sent_at: null,
        responded_at: null,
        responded_by: null,
      };
      save({ ...current(), proposals: [created, ...current().proposals] });
      return created;
    },
    async finaliseProposal(id) {
      const profile = current().billing_profiles.at(0);
      const next = profile?.next_proposal_number ?? 1;
      const finalised = changeProposal(id, (proposal) => {
        if (proposal.status !== "draft") throw new Error("This proposal has already been finalised.");
        const customer = current().customers.find((row) => row.id === proposal.customer_id);
        const problem = findProposalProblem(proposal, profile, customer);
        if (problem || !profile || !customer) throw new Error(problem ?? "Choose who it is for.");
        const { id: _customer, ...buyer } = customer;
        const { business_name, address, email, phone, company_number, vat_number } = profile;
        return {
          status: "sent",
          number: formatInvoiceNumber("PRO-", next),
          sent_at: new Date().toISOString(),
          seller: { business_name, address, email, phone, company_number, vat_number },
          buyer,
        };
      });
      save({
        ...current(),
        billing_profiles: current().billing_profiles.map((row) => ({ ...row, next_proposal_number: next + 1 })),
      });
      return finalised;
    },
    async closeProposal(id, outcome, responder) {
      return changeProposal(id, (proposal) => {
        if (proposal.status !== "sent") throw new Error("This proposal is not waiting for an answer.");
        if (outcome !== "withdrawn" && responder.trim().length < 2) throw new Error("Enter who gave the answer.");
        return {
          status: outcome,
          responded_at: new Date().toISOString(),
          responded_by: outcome === "withdrawn" ? null : `${responder.trim()} (recorded by us)`,
        };
      });
    },
    async invoiceProposal(id, percent) {
      const proposal = current().proposals.find((row) => row.id === id);
      if (proposal?.status !== "accepted") throw new Error("Only an accepted proposal can be invoiced.");
      if (!Number.isInteger(percent) || percent < 1 || percent > 100 - proposal.invoiced_percent) {
        throw new Error("Choose a percentage that has not been invoiced yet.");
      }
      const today = todayKey();
      const invoice = await this.saveInvoiceDraft(null, {
        customer_id: proposal.customer_id,
        issue_date: today,
        supply_date: today,
        due_date: addDays(today, current().billing_profiles.at(0)?.payment_terms_days ?? 30),
        reference: proposal.number,
        notes: null,
        vat_treatment: proposal.vat_treatment,
        cis_rate: 0,
        lines: stageLines(proposal, percent),
      });
      changeProposal(id, (row) => ({ invoiced_percent: row.invoiced_percent + percent }));
      return invoice;
    },
  };
}
