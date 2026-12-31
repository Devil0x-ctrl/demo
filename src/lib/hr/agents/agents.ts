import type { Permissions } from "../permissions";

/** The agents that do a job, not only answer. Each one only ever works on one kind of record. */
export const WORK_AGENT_IDS = ["invoices", "proposals", "rent", "people"] as const;
export type WorkAgentId = (typeof WORK_AGENT_IDS)[number];

export interface AgentRule {
  agent: WorkAgentId;
  enabled: boolean;
  mode: "ask" | "auto";
  first_days: number;
  repeat_days: number;
}

interface WorkAgent {
  title: string;
  description: string;
  /** Matches `can_use_agent` in the database. */
  needs: keyof Permissions;
  industry?: string;
  /** May send its standard words by itself, when the company allows it. */
  canBeAutomatic: boolean;
  firstLabel: string;
  first_days: number;
}

export const WORK_AGENTS: Record<WorkAgentId, WorkAgent> = {
  invoices: {
    title: "Invoice agent",
    description: "Sends new invoices, reminds people before and after the due date, and points out unfinished drafts.",
    needs: "finance",
    canBeAutomatic: true,
    firstLabel: "Days after the due date before the first reminder",
    first_days: 1,
  },
  proposals: {
    title: "Proposals agent",
    description: "Follows up proposals nobody has answered, and says when an accepted proposal needs an invoice.",
    needs: "manageWork",
    canBeAutomatic: true,
    firstLabel: "Days to wait for an answer before following up",
    first_days: 5,
  },
  rent: {
    title: "Rent agent",
    description: "Reminds tenants about late rent. The words get firmer if it goes on, and point to free help.",
    needs: "manageWork",
    industry: "lettings",
    canBeAutomatic: false,
    firstLabel: "Days rent is late before the first reminder",
    first_days: 3,
  },
  people: {
    title: "People agent",
    description:
      "Asks staff for new right to work papers in time, and points out late starter tasks and waiting leave.",
    needs: "manageHr",
    canBeAutomatic: false,
    firstLabel: "Days before papers run out to ask for new ones",
    first_days: 60,
  },
};

export const defaultRule = (agent: WorkAgentId): AgentRule => ({
  agent,
  enabled: true,
  mode: "ask",
  first_days: WORK_AGENTS[agent].first_days,
  repeat_days: 7,
});

export const isWorkAgent = (value: unknown): value is WorkAgentId => WORK_AGENT_IDS.includes(value as WorkAgentId);

/** The agents this login can open, whether or not the company has them switched on. */
export const agentsFor = (can: Permissions, industry: string | null) =>
  WORK_AGENT_IDS.filter((id) => {
    const { needs, industry: only } = WORK_AGENTS[id];
    return can[needs] && (!only || only === industry);
  });
