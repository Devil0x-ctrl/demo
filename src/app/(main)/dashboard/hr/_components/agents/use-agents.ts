"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { toast } from "@/components/ui/toast";
import { type AgentRule, agentsFor, defaultRule, isWorkAgent, type WorkAgentId } from "@/lib/hr/agents/agents";
import { type AgentAction, findJobs } from "@/lib/hr/agents/jobs";
import { DEMO_AGENTS_KEY } from "@/lib/hr/store";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "../hr-provider";

interface Saved {
  rules: AgentRule[];
  actions: AgentAction[];
}

/** Missing tables mean the database has not had this update yet. */
const NOT_THERE = new Set(["PGRST205", "42P01"]);
const NOTHING: Saved = { rules: [], actions: [] };
/** Tells every part of the page that shows agents to read again. */
const CHANGED = "hr-agents-changed";
const announce = () => window.dispatchEvent(new Event(CHANGED));

function readDemo(): Saved {
  try {
    return { ...NOTHING, ...(JSON.parse(localStorage.getItem(DEMO_AGENTS_KEY) ?? "{}") as Partial<Saved>) };
  } catch {
    return NOTHING;
  }
}

function writeDemo(saved: Saved) {
  try {
    localStorage.setItem(DEMO_AGENTS_KEY, JSON.stringify(saved));
  } catch {
    // Browsers can block or run out of storage. The demo then forgets this when the page is reloaded.
  }
}

/** The agents this person may use, how the company set them up, and what each one has ready. */
export function useAgents() {
  const { workspace, data, can } = useHr();
  const isLive = workspace.mode === "live";
  const { id: organisationId, industry, name } = workspace.organisation;
  const [saved, setSaved] = useState<Saved>(NOTHING);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");

  const load = useCallback(async () => {
    if (!isLive) {
      setSaved(readDemo());
      setState("ready");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const since = new Date(Date.now() - 61 * 86_400_000).toISOString();
    const [rules, actions] = await Promise.all([
      supabase
        .from("agent_rules")
        .select("agent, enabled, mode, first_days, repeat_days")
        .eq("organisation_id", organisationId),
      supabase
        .from("agent_actions")
        .select("agent, record_id, outcome, is_auto, created_at")
        .eq("organisation_id", organisationId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);
    const error = rules.error ?? actions.error;
    if (error) {
      setState(NOT_THERE.has(error.code) ? "missing" : "error");
      return;
    }
    setSaved({ rules: rules.data as AgentRule[], actions: actions.data as AgentAction[] });
    setState("ready");
  }, [isLive, organisationId]);

  useEffect(() => {
    void load();
    const again = () => void load();
    window.addEventListener(CHANGED, again);
    return () => window.removeEventListener(CHANGED, again);
  }, [load]);

  const ruleOf = useCallback(
    (agent: WorkAgentId) => saved.rules.find((row) => row.agent === agent) ?? defaultRule(agent),
    [saved.rules],
  );
  // A list made before the history has loaded could remind someone twice.
  const work = useMemo(
    () =>
      agentsFor(can, industry).map((agent) => ({
        agent,
        rule: ruleOf(agent),
        jobs: state === "ready" ? findJobs(agent, data, ruleOf(agent), saved.actions, name) : [],
      })),
    [can, industry, ruleOf, state, data, saved.actions, name],
  );

  const saveRule = async (rule: AgentRule): Promise<boolean> => {
    if (!isLive) {
      const now = readDemo();
      writeDemo({ ...now, rules: [...now.rules.filter((row) => row.agent !== rule.agent), rule] });
      announce();
      return true;
    }
    const { error } = await createSupabaseBrowserClient()
      .from("agent_rules")
      .upsert({ ...rule, organisation_id: organisationId }, { onConflict: "organisation_id,agent" });
    if (error) toast.add({ type: "error", title: "Not saved", description: "Check your connection and try again." });
    else announce();
    return !error;
  };

  /** Notes what a person did, so the same thing is not offered again tomorrow. Sent emails are noted by the server. */
  const note = async (agent: WorkAgentId, recordId: string, outcome: AgentAction["outcome"]): Promise<boolean> => {
    if (!isLive) {
      const now = readDemo();
      const action = { agent, record_id: recordId, outcome, created_at: new Date().toISOString() };
      writeDemo({ ...now, actions: [action, ...now.actions].slice(0, 500) });
      announce();
      return true;
    }
    const { error } = await createSupabaseBrowserClient()
      .from("agent_actions")
      .insert({ agent, record_id: recordId, outcome, organisation_id: organisationId });
    if (error) toast.add({ type: "error", title: "Not saved", description: "Check your connection and try again." });
    else announce();
    return !error;
  };

  return {
    state,
    work,
    actions: saved.actions.filter((row) => isWorkAgent(row.agent)),
    ruleOf,
    saveRule,
    note,
    refresh: announce,
  };
}
