import { createAgentUIStreamResponse } from "ai";

import { isAgentId } from "@/lib/hr/ai/agents";
import { createHrAgent } from "@/lib/hr/ai/create-agent";
import { createDemoData, DEMO_WORKSPACE } from "@/lib/hr/demo-data";
import { findIndustry } from "@/lib/hr/industries";
import { loadHrData } from "@/lib/hr/store";
import { emptyHrData, FINANCE_TABLES, HR_TABLES, type HrData, type Workspace } from "@/lib/hr/types";
import { findModule } from "@/lib/hr/work";
import { getLiveWorkspace } from "@/lib/hr/workspace";
import { isSameOrigin } from "@/lib/same-origin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const AI_TABLES = HR_TABLES.filter((table) => !FINANCE_TABLES.includes(table));
const MAX_BODY_BYTES = 2_000_000;
const MAX_MESSAGES = 40;

const refuse = (status: number, message: string) => new Response(message, { status });

/** The sample workspace lives in the browser, so its records arrive with the request. */
function readSampleData(value: unknown): HrData {
  if (typeof value !== "object" || value === null) return createDemoData();
  const tables = value as Record<string, unknown>;
  const data = emptyHrData();
  for (const table of AI_TABLES) {
    if (Array.isArray(tables[table])) Object.assign(data, { [table]: tables[table] });
  }
  return data;
}

export async function POST(request: Request) {
  // Browsers always send this header, so another site cannot spend the AI allowance.
  if (!isSameOrigin(request)) return refuse(403, "Request not allowed.");

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return refuse(413, "This conversation is too long. Start a new one.");
  let body: { agent?: unknown; messages?: unknown; sampleData?: unknown; industry?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, "The request could not be read.");
  }
  if (!isAgentId(body.agent) || !Array.isArray(body.messages) || body.messages.length === 0) {
    return refuse(400, "The request could not be read.");
  }
  if (body.messages.length > MAX_MESSAGES) return refuse(413, "This conversation is too long. Start a new one.");

  let workspace: Workspace;
  let data: HrData;
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const liveWorkspace = await getLiveWorkspace(supabase);
    if (!liveWorkspace) return refuse(401, "Log in to use the assistant.");
    const { data: allowed, error } = await supabase.rpc("use_ai_request", {
      target_org: liveWorkspace.organisation.id,
    });
    if (error) return refuse(503, "The assistant is unavailable. Try again shortly.");
    if (!allowed) return refuse(429, "Your company has used today's AI allowance. It resets tomorrow.");
    workspace = liveWorkspace;
    data = await loadHrData(supabase, liveWorkspace.organisation.id, AI_TABLES);
    data.people_records = data.people_records.filter((row) => !findModule(row.module)?.keepFromAi);
  } else {
    // Without logins, a public site would let anyone spend the AI budget.
    if (process.env.VERCEL_ENV === "production") {
      return refuse(403, "The assistant switches on once accounts are connected.");
    }
    const industry = typeof body.industry === "string" ? (findIndustry(body.industry)?.value ?? null) : null;
    workspace = { ...DEMO_WORKSPACE, organisation: { ...DEMO_WORKSPACE.organisation, industry } };
    data = readSampleData(body.sampleData);
  }

  return createAgentUIStreamResponse({
    agent: createHrAgent(body.agent, workspace, data),
    uiMessages: body.messages,
    abortSignal: request.signal,
    onError: (error) => {
      const message = error instanceof Error ? error.message : "";
      if (/credit|billing|payment|card|quota/i.test(message)) {
        return "AI Gateway needs credit or a payment method on Vercel before the assistant can answer.";
      }
      if (/auth|api key|oidc|unauthori/i.test(message)) {
        return "The assistant is not connected to AI Gateway on this deployment.";
      }
      return "The assistant could not answer. Please try again.";
    },
  });
}
