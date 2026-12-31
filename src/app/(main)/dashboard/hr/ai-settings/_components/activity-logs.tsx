"use client";

import { useEffect, useState } from "react";

import { isWorkAgent, WORK_AGENTS } from "@/lib/hr/agents/agents";
import { AGENTS, isAgentId } from "@/lib/hr/ai/agents";
import { ROLE_LABELS } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "../../_components/hr-provider";
import { RecordTable, StatusBadge, TwoLine } from "../../_components/page-kit";

interface AiUse {
  id: string;
  person: string;
  role: OrgRole;
  helper: string;
  outcome: string;
  reason: string | null;
  hidden_count: number;
  created_at: string;
}

interface Download {
  id: string;
  person: string;
  file_name: string;
  row_count: number;
  created_at: string;
}

const REASONS: Record<string, string> = {
  override: "Tried to change the AI's rules",
  impersonation: "Claimed to be someone else",
  bulk: "Asked for whole sets of records",
  encoding: "Asked for records in code",
  topic: "Outside their role",
  role_off: "AI is off for their role",
  daily_limit: "Reached their daily limit",
  company_limit: "Company limit reached",
  key_locked: "The saved key could not be unlocked",
};

const OUTCOMES: Record<string, [status: string, label: string]> = {
  answered: ["completed", "Answered"],
  blocked: ["declined", "Blocked"],
  failed: ["draft", "Failed"],
  started: ["draft", "Not finished"],
};

const helperName = (helper: string) => {
  if (isAgentId(helper)) return AGENTS[helper].title;
  const agent = helper.replace(/^agent-/, "");
  return isWorkAgent(agent) ? `${WORK_AGENTS[agent].title}, wording` : helper;
};

const formatTime = (value: string) =>
  new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });

export function ActivityLogs() {
  const { workspace } = useHr();
  const organisationId = workspace.organisation.id;
  const [uses, setUses] = useState<AiUse[]>([]);
  const [downloads, setDownloads] = useState<Download[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let current = true;
    const supabase = createSupabaseBrowserClient();
    void Promise.all([
      supabase.rpc("list_ai_activity", { target_org: organisationId }),
      supabase.rpc("list_downloads", { target_org: organisationId }),
    ]).then(([ai, files]) => {
      if (!current) return;
      setUses((ai.data ?? []) as AiUse[]);
      setDownloads((files.data ?? []) as Download[]);
      setState(ai.error || files.error ? "error" : "ready");
    });
    return () => {
      current = false;
    };
  }, [organisationId]);

  const empty = (ready: string) => {
    if (state === "loading") return "Loading";
    return state === "error" ? "This list could not be loaded" : ready;
  };

  return (
    <>
      <RecordTable
        title="AI activity"
        description="The last 200 uses. Questions and answers are not kept."
        rows={uses}
        emptyTitle={empty("Nobody has used AI yet")}
        emptyDescription="Reload the page to see the latest."
        searchText={(row) => `${row.person} ${OUTCOMES[row.outcome]?.[1]}`}
        columns={[
          { header: "Person", cell: (row) => <TwoLine primary={row.person} secondary={ROLE_LABELS[row.role]} /> },
          { header: "Helper", cell: (row) => helperName(row.helper) },
          {
            header: "Result",
            cell: (row) => <StatusBadge status={OUTCOMES[row.outcome][0]} label={OUTCOMES[row.outcome][1]} />,
          },
          {
            header: "Note",
            cell: (row) => {
              if (row.reason) return REASONS[row.reason] ?? "";
              if (row.hidden_count === 0) return "";
              return `${row.hidden_count} private detail${row.hidden_count === 1 ? "" : "s"} hidden`;
            },
          },
          { header: "When", cell: (row) => formatTime(row.created_at) },
        ]}
      />
      <RecordTable
        title="Downloads"
        rows={downloads}
        emptyTitle={empty("Nobody has downloaded a file yet")}
        emptyDescription="Reload the page to see the latest."
        searchText={(row) => `${row.person} ${row.file_name}`}
        columns={[
          { header: "Person", cell: (row) => row.person },
          { header: "File", cell: (row) => row.file_name },
          { header: "Records", align: "right", cell: (row) => row.row_count },
          { header: "When", cell: (row) => formatTime(row.created_at) },
        ]}
      />
    </>
  );
}
