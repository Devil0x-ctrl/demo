"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { toast } from "@/components/ui/toast";
import { getPermissions, type Permissions } from "@/lib/hr/permissions";
import { createDemoStore, createLiveStore, type HrStore, type OrganisationChanges, resetDemo } from "@/lib/hr/store";
import { emptyHrData, type HrData, type HrTable, type HrTables, type NewRow, type Workspace } from "@/lib/hr/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface HrContextValue {
  workspace: Workspace;
  can: Permissions;
  data: HrData;
  status: "loading" | "ready" | "error";
  error: string | null;
  /** The signed-in person's own employee record, when one is linked. */
  ownEmployeeId: string | null;
  reload: () => Promise<void>;
  resetSampleData: () => Promise<void>;
  /** Each change returns null when it fails, after telling the person why. */
  insert: <K extends HrTable>(table: K, rows: NewRow<K>[], message?: string) => Promise<HrTables[K][] | null>;
  update: <K extends HrTable>(
    table: K,
    id: string,
    changes: Partial<NewRow<K>>,
    message?: string,
  ) => Promise<HrTables[K] | null>;
  remove: (table: HrTable, id: string, message?: string) => Promise<boolean>;
  updateOrganisation: (changes: OrganisationChanges, message?: string) => Promise<boolean>;
}

const HrContext = createContext<HrContextValue | null>(null);

export function useHr(): HrContextValue {
  const context = useContext(HrContext);
  if (!context) throw new Error("useHr must be used inside HrProvider.");
  return context;
}

const describe = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

const reportFailure = (error: unknown) =>
  toast.add({ type: "error", title: "Change not saved", description: describe(error) });

export function HrProvider({
  workspace: initialWorkspace,
  children,
}: Readonly<{ workspace: Workspace; children: ReactNode }>) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [store, setStore] = useState<HrStore>(() =>
    workspace.mode === "live"
      ? createLiveStore(createSupabaseBrowserClient(), workspace.organisation.id)
      : createDemoStore(),
  );
  const [data, setData] = useState<HrData>(emptyHrData);
  const [status, setStatus] = useState<HrContextValue["status"]>("loading");
  const [error, setError] = useState<string | null>(null);

  const loadFrom = useCallback(async (source: HrStore) => {
    try {
      setData(await source.load());
      setWorkspace((previous) => ({
        ...previous,
        organisation: { ...previous.organisation, ...source.savedOrganisation() },
      }));
      setError(null);
      setStatus("ready");
    } catch (loadError) {
      setError(describe(loadError));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void loadFrom(store);
  }, [loadFrom, store]);

  const value = useMemo<HrContextValue>(
    () => ({
      workspace,
      can: getPermissions(workspace.role),
      data,
      status,
      error,
      ownEmployeeId: data.employees.find((employee) => employee.linked_user_id === workspace.user.id)?.id ?? null,
      reload: () => loadFrom(store),
      resetSampleData: async () => {
        resetDemo();
        setWorkspace(initialWorkspace);
        setStore(createDemoStore());
      },
      insert: async (table, rows, message) => {
        try {
          const created = await store.insert(table, rows);
          setData((previous) => ({ ...previous, [table]: [...created, ...previous[table]] }));
          if (message) toast.add({ type: "success", title: message });
          return created;
        } catch (insertError) {
          reportFailure(insertError);
          return null;
        }
      },
      update: async (table, id, changes, message) => {
        try {
          const updated = await store.update(table, id, changes);
          setData((previous) => ({
            ...previous,
            [table]: previous[table].map((row) => (row.id === id ? updated : row)),
          }));
          if (message) toast.add({ type: "success", title: message });
          return updated;
        } catch (updateError) {
          reportFailure(updateError);
          return null;
        }
      },
      remove: async (table, id, message) => {
        try {
          await store.remove(table, id);
          setData((previous) => ({
            ...previous,
            [table]: (previous[table] as { id: string }[]).filter((row) => row.id !== id),
          }));
          if (message) toast.add({ type: "success", title: message });
          return true;
        } catch (removeError) {
          reportFailure(removeError);
          return false;
        }
      },
      updateOrganisation: async (changes, message) => {
        try {
          await store.updateOrganisation(changes);
          setWorkspace((previous) => ({ ...previous, organisation: { ...previous.organisation, ...changes } }));
          if (message) toast.add({ type: "success", title: message });
          return true;
        } catch (updateError) {
          reportFailure(updateError);
          return false;
        }
      },
    }),
    [workspace, initialWorkspace, data, status, error, store, loadFrom],
  );

  return <HrContext.Provider value={value}>{children}</HrContext.Provider>;
}
