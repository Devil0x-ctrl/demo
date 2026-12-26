import type { SupabaseClient } from "@supabase/supabase-js";

import { createDemoData } from "./demo-data";
import { addDays, todayKey } from "./format";
import {
  emptyHrData,
  HR_TABLES,
  type HrData,
  type HrTable,
  type HrTables,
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
}

export type OrganisationChanges = Partial<Omit<Organisation, "id">>;

const DEMO_KEY = "hr-workspace-demo-v2";
const DEMO_ORGANISATION_KEY = "hr-workspace-demo-organisation-v1";
const PAGE_SIZE = 1000;

/** Reads every permitted row. Shifts and timesheets cover the last 13 months. */
export async function loadHrData(supabase: SupabaseClient, organisationId: string): Promise<HrData> {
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
  return { ...emptyHrData(), ...Object.fromEntries(await Promise.all(HR_TABLES.map(loadTable))) };
}

function friendlyError(error: { code?: string; message: string }): Error {
  if (error.code === "42501") return new Error("You do not have permission to make this change.");
  if (error.code === "23505") return new Error("A record with these details already exists.");
  if (error.code === "23503") return new Error("This record is linked to other records and cannot be changed.");
  if (error.code === "PGRST116") return new Error("You do not have permission to make this change.");
  return new Error(error.message);
}

export function createLiveStore(supabase: SupabaseClient, organisationId: string): HrStore {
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
  };
}
