import type { SupabaseClient } from "@supabase/supabase-js";

import { createDemoData } from "./demo-data";
import { addDays, todayKey } from "./format";
import { calculateInvoice, findInvoiceProblem, formatInvoiceNumber } from "./invoice";
import {
  emptyHrData,
  HR_TABLES,
  type HrData,
  type HrTable,
  type HrTables,
  type Invoice,
  type InvoiceDraft,
  type NewRow,
  type Organisation,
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
}

export type OrganisationChanges = Partial<Omit<Organisation, "id">>;

const DEMO_KEY = "hr-workspace-demo-v3";
const DEMO_ORGANISATION_KEY = "hr-workspace-demo-organisation-v1";
const PAGE_SIZE = 1000;

/** Reads every permitted row. Shifts and timesheets cover the last 13 months. */
export async function loadHrData(
  supabase: SupabaseClient,
  organisationId: string,
  tables: readonly HrTable[] = HR_TABLES,
): Promise<HrData> {
  const since = addDays(todayKey(), -400);
  const loadTable = async (table: HrTable) => {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      let query = supabase.from(table).select("*").eq("organisation_id", organisationId);
      if (table === "shifts") query = query.gte("starts_at", since);
      if (table === "timesheets") query = query.gte("work_date", since);
      const { data, error } = await query.order("id").range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(`Could not load ${table.replaceAll("_", " ")}: ${error.message}`);
      rows.push(...data);
      if (data.length < PAGE_SIZE) return [table, rows] as const;
    }
  };
  return { ...emptyHrData(), ...Object.fromEntries(await Promise.all(tables.map(loadTable))) };
}

function friendlyError(error: { code?: string; message: string }): Error {
  // Checks written into the database already explain themselves.
  if (["22023", "54000"].includes(error.code ?? "")) return new Error(`${error.message}.`);
  if (error.code === "23514") return new Error("One of the values is not valid. Check the form and try again.");
  if (error.code === "42501") return new Error("You do not have permission to make this change.");
  if (error.code === "23505") return new Error("A record with these details already exists.");
  if (error.code === "23503") return new Error("This record is linked to other records and cannot be changed.");
  if (error.code === "PGRST116") return new Error("You do not have permission to make this change.");
  return new Error(error.message);
}

export function createLiveStore(supabase: SupabaseClient, organisationId: string): HrStore {
  const runInvoiceAction = async (action: string, values: Record<string, unknown>) => {
    const { data, error } = await supabase.rpc(action, values);
    if (error) throw friendlyError(error);
    return data as Invoice;
  };

  return {
    load: () => loadHrData(supabase, organisationId),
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
    issueInvoice: (id) => runInvoiceAction("issue_invoice", { target_invoice: id }),
    recordInvoicePayment: (id, amount) => runInvoiceAction("record_invoice_payment", { target_invoice: id, amount }),
    voidInvoice: (id) => runInvoiceAction("void_invoice", { target_invoice: id }),
  };
}

function readDemo(): HrData {
  try {
    const saved = localStorage.getItem(DEMO_KEY);
    if (saved) return { ...emptyHrData(), ...(JSON.parse(saved) as Partial<HrData>) };
  } catch {
    // Unreadable demo data is replaced with a fresh sample.
  }
  return createDemoData();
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
    localStorage.removeItem(DEMO_ORGANISATION_KEY);
  } catch {
    // Nothing was stored.
  }
}

export function createDemoStore(): HrStore {
  let data: HrData | null = null;
  const current = () => {
    data ??= readDemo();
    return data;
  };
  const save = (next: HrData) => {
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
      save({ ...current(), [table]: (current()[table] as { id: string }[]).filter((row) => row.id !== id) });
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
          payment_terms_days: _terms,
          invoice_prefix: prefix,
          next_invoice_number: next,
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
  };
}
