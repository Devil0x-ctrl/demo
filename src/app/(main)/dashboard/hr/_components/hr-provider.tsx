"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { toast } from "@/components/ui/toast";
import { findAlerts } from "@/lib/hr/alerts";
import type { ImportResult } from "@/lib/hr/donations/merge";
import type { DonationInput } from "@/lib/hr/donations/read";
import { getPermissions, type Permissions } from "@/lib/hr/permissions";
import {
  createDemoStore,
  createLiveStore,
  type HrStore,
  type OrganisationChanges,
  type ProposalOutcome,
  resetDemo,
} from "@/lib/hr/store";
import {
  emptyHrData,
  type HrData,
  type HrTable,
  type HrTables,
  type Invoice,
  type InvoiceDraft,
  type NewRow,
  type Proposal,
  type ProposalDraft,
  type SurveyResults,
  type Workspace,
} from "@/lib/hr/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { setIndustry } from "@/stores/industry-store";

import { callApi } from "./call-api";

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
  invoices: InvoiceActions;
  proposals: ProposalActions;
  surveys: SurveyActions;
  donations: DonationActions;
}

interface DonationActions {
  save: (donations: DonationInput[]) => Promise<ImportResult | null>;
  markClaimed: (ids: string[]) => Promise<number | null>;
}

interface InvoiceActions {
  save: (id: string | null, draft: InvoiceDraft) => Promise<Invoice | null>;
  issue: (id: string) => Promise<Invoice | null>;
  recordPayment: (id: string, amount: number) => Promise<Invoice | null>;
  cancel: (id: string) => Promise<Invoice | null>;
}

interface SurveyActions {
  setStatus: (id: string, status: "open" | "closed") => Promise<boolean>;
  submit: (id: string, scores: number[], comment: string) => Promise<boolean>;
  results: (id: string) => Promise<SurveyResults | null>;
}

interface ProposalActions {
  save: (id: string | null, draft: ProposalDraft) => Promise<Proposal | null>;
  finalise: (id: string) => Promise<Proposal | null>;
  close: (id: string, outcome: ProposalOutcome, responder: string) => Promise<Proposal | null>;
  invoice: (id: string, percent: number) => Promise<Invoice | null>;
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

  const changeInvoice = useCallback(async (action: () => Promise<Invoice>, message: string) => {
    try {
      const invoice = await action();
      setData((previous) => ({
        ...previous,
        invoices: [invoice, ...previous.invoices.filter((row) => row.id !== invoice.id)],
      }));
      toast.add({ type: "success", title: message });
      return invoice;
    } catch (invoiceError) {
      reportFailure(invoiceError);
      return null;
    }
  }, []);

  const changeProposal = useCallback(async (action: () => Promise<Proposal>, message: string) => {
    try {
      const proposal = await action();
      setData((previous) => ({
        ...previous,
        proposals: [proposal, ...previous.proposals.filter((row) => row.id !== proposal.id)],
      }));
      toast.add({ type: "success", title: message });
      return proposal;
    } catch (proposalError) {
      reportFailure(proposalError);
      return null;
    }
  }, []);

  // The menu sits outside this provider and changes with the industry.
  useEffect(() => {
    setIndustry(workspace.organisation.industry);
  }, [workspace.organisation.industry]);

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
          // Slack and Teams hear about new requests. A failed alert never undoes the saved record.
          if (workspace.mode === "live" && data.integrations.some((row) => ["slack", "teams"].includes(row.kind))) {
            for (const { alert, recordId } of findAlerts(table, created)) {
              void callApi("/api/hr/notify", "POST", { alert, recordId });
            }
          }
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
      invoices: {
        save: (id, draft) => changeInvoice(() => store.saveInvoiceDraft(id, draft), "Draft saved"),
        issue: (id) => changeInvoice(() => store.issueInvoice(id), "Invoice issued"),
        recordPayment: (id, amount) => changeInvoice(() => store.recordInvoicePayment(id, amount), "Payment recorded"),
        cancel: (id) => changeInvoice(() => store.voidInvoice(id), "Invoice cancelled"),
      },
      donations: {
        save: async (donations) => {
          try {
            return await store.importDonations(donations);
          } catch (importError) {
            reportFailure(importError);
            return null;
          } finally {
            // Part of a long file may have been saved, so the page always shows what is really there.
            await loadFrom(store);
          }
        },
        markClaimed: async (ids) => {
          try {
            const count = await store.markGiftAidClaimed(ids);
            await loadFrom(store);
            return count;
          } catch (claimError) {
            reportFailure(claimError);
            return null;
          }
        },
      },
      surveys: {
        setStatus: async (id, status) => {
          try {
            const survey = await store.surveys.setStatus(id, status);
            setData((previous) => ({
              ...previous,
              surveys: previous.surveys.map((row) => (row.id === id ? survey : row)),
            }));
            toast.add({ type: "success", title: status === "open" ? "Survey opened" : "Survey closed" });
            return true;
          } catch (surveyError) {
            reportFailure(surveyError);
            return false;
          }
        },
        submit: async (id, scores, comment) => {
          try {
            await store.surveys.submit(id, scores, comment);
            setData((previous) => ({
              ...previous,
              survey_participation: [...previous.survey_participation, { id, survey_id: id }],
            }));
            toast.add({
              type: "success",
              title: "Thank you",
              description: "Your answers were sent without your name.",
            });
            return true;
          } catch (surveyError) {
            reportFailure(surveyError);
            return false;
          }
        },
        results: async (id) => {
          try {
            return await store.surveys.results(id);
          } catch (surveyError) {
            reportFailure(surveyError);
            return null;
          }
        },
      },
      proposals: {
        save: (id, draft) => changeProposal(() => store.saveProposalDraft(id, draft), "Draft saved"),
        finalise: (id) => changeProposal(() => store.finaliseProposal(id), "Proposal ready to send"),
        close: (id, outcome, responder) =>
          changeProposal(() => store.closeProposal(id, outcome, responder), "Answer recorded"),
        invoice: async (id, percent) => {
          const invoice = await changeInvoice(() => store.invoiceProposal(id, percent), "Draft invoice created");
          if (invoice) {
            setData((previous) => ({
              ...previous,
              proposals: previous.proposals.map((row) =>
                row.id === id ? { ...row, invoiced_percent: row.invoiced_percent + percent } : row,
              ),
            }));
          }
          return invoice;
        },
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
    [workspace, initialWorkspace, data, status, error, store, loadFrom, changeInvoice, changeProposal],
  );

  return <HrContext.Provider value={value}>{children}</HrContext.Provider>;
}
