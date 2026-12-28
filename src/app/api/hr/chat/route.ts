import {
  createAgentUIStreamResponse,
  createUIMessageStream,
  createUIMessageStreamResponse,
  gateway,
  type LanguageModel,
  wrapLanguageModel,
} from "ai";
import { z } from "zod";

import { demoUserId } from "@/lib/demo/people";
import { isAgentId } from "@/lib/hr/ai/agents";
import { createHrAgent, defaultModel } from "@/lib/hr/ai/create-agent";
import { createGuard, screenQuestion } from "@/lib/hr/ai/guard";
import { isAiProvider } from "@/lib/hr/ai/providers";
import { AI_TABLES, allowedTopics, canUseAgent, limitData } from "@/lib/hr/ai/topics";
import { createDemoData, DEMO_WORKSPACE } from "@/lib/hr/demo-data";
import { findIndustry } from "@/lib/hr/industries";
import { ROLE_LABELS } from "@/lib/hr/permissions";
import { loadHrData } from "@/lib/hr/store";
import { emptyHrData, type HrData, type OrgRole, type Workspace } from "@/lib/hr/types";
import { isSameOrigin } from "@/lib/same-origin";
import { type AiCredentials, createModel } from "@/lib/server/ai-model";
import { readDemoKey } from "@/lib/server/demo-ai-key";
import { aiKeyPurpose, openSecret } from "@/lib/server/secret-box";
import { openSession } from "@/lib/server/session";
import { isDemo } from "@/lib/server/workspace";

export const maxDuration = 60;

const MAX_BODY_BYTES = 2_000_000;
const MAX_MESSAGES = 40;

const refuse = (status: number, message: string) => new Response(message, { status });

/** Answers in the chat without using any AI. */
function say(text: string) {
  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      execute: ({ writer }) => {
        writer.write({ type: "text-start", id: "notice" });
        writer.write({ type: "text-delta", id: "notice", delta: text });
        writer.write({ type: "text-end", id: "notice" });
      },
    }),
  });
}

const LIMIT_MESSAGES: Record<string, string> = {
  role_off: "Your company has switched the AI off for your role. An owner or administrator can change this.",
  daily_limit: "You have reached your AI limit for today. It opens again within 24 hours.",
  company_limit: "Your company has used today's AI allowance. It resets tomorrow.",
};

const beginSchema = z.object({
  allowed: z.boolean(),
  reason: z.string().optional(),
  activity: z.string().optional(),
  topics: z.array(z.string()).nullish(),
  connection: z.object({ provider: z.string(), model: z.string(), ciphertext: z.string() }).nullish(),
});

const partSchema = z.looseObject({ type: z.string(), text: z.string().optional() });
const messageSchema = z.looseObject({ role: z.string(), parts: z.array(partSchema) });

/** Reads the conversation. A browser may only send its own side and the assistant's, never instructions. */
function readMessages(value: unknown) {
  const parsed = z.array(messageSchema).min(1).max(MAX_MESSAGES).safeParse(value);
  return parsed.success ? parsed.data.filter(({ role }) => role === "user" || role === "assistant") : null;
}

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

interface Access {
  workspace: Workspace;
  data: HrData;
  topics: string[] | null;
  credentials: AiCredentials | null;
  finish: (outcome: "answered" | "blocked" | "failed", reason: string | null, hidden: number) => Promise<void>;
}

async function openLiveAccess(request: Request, helper: string): Promise<Access | Response> {
  const session = await openSession(request);
  if (session.refused) return refuse(session.refused.status, "Log in to use the assistant.");
  const { supabase, workspace } = session;
  const organisationId = workspace.organisation.id;
  const { data, error } = await supabase.rpc("begin_ai_request", { target_org: organisationId, target_helper: helper });
  const begin = beginSchema.safeParse(data);
  if (error || !begin.success) return refuse(503, "The assistant is unavailable. Try again shortly.");
  if (!begin.data.allowed)
    return say(LIMIT_MESSAGES[begin.data.reason ?? ""] ?? "The assistant is not available to you.");

  const { activity, connection, topics } = begin.data;
  const finish: Access["finish"] = async (outcome, reason, hidden) => {
    await supabase.rpc("finish_ai_request", {
      target_activity: activity,
      new_outcome: outcome,
      new_reason: reason,
      hidden,
    });
  };
  let credentials: AiCredentials | null = null;
  if (connection && isAiProvider(connection.provider)) {
    const key = openSecret(connection.ciphertext, aiKeyPurpose(organisationId, connection.provider));
    // The company chose its own AI account, so staff data is never quietly sent to a different one.
    if (!key) {
      await finish("failed", "key_locked", 0);
      return refuse(503, "Your company's AI key could not be unlocked. Ask IT to add it again.");
    }
    credentials = { provider: connection.provider, model: connection.model, key };
  }
  return {
    workspace,
    data: await loadHrData(supabase, organisationId, AI_TABLES),
    topics: topics ?? null,
    credentials,
    finish,
  };
}

async function openDemoAccess(body: Record<string, unknown>): Promise<Access | Response> {
  const credentials = await readDemoKey();
  // Without logins, anyone who finds the site could spend its AI budget. Visitors can still use their own key.
  if (process.env.VERCEL && !credentials) {
    return refuse(403, "Add your own key on the AI & security page to use AI here.");
  }
  const industry = typeof body.industry === "string" ? (findIndustry(body.industry)?.value ?? null) : null;
  // The sample site has no real people in it, so visitors can try each role.
  const role =
    typeof body.role === "string" && Object.hasOwn(ROLE_LABELS, body.role) ? (body.role as OrgRole) : "owner";
  const rule = z.object({ enabled: z.boolean(), topics: z.array(z.string()) }).safeParse(body.rule);
  if (rule.success && !rule.data.enabled) return say(LIMIT_MESSAGES.role_off);
  return {
    workspace: {
      ...DEMO_WORKSPACE,
      role,
      user: { ...DEMO_WORKSPACE.user, id: demoUserId(role) },
      organisation: { ...DEMO_WORKSPACE.organisation, industry },
    },
    data: readSampleData(body.sampleData),
    topics: rule.success ? rule.data.topics : null,
    credentials,
    finish: async () => undefined,
  };
}

function describeFailure(error: unknown, ownKey: boolean): string {
  const message = error instanceof Error ? error.message : "";
  if (/credit|billing|payment|card|quota|insufficient/i.test(message)) {
    return ownKey ? "Your AI account needs credit or a payment method." : "The built-in AI is not available right now.";
  }
  if (/auth|api key|oidc|unauthori/i.test(message)) {
    return ownKey ? "Your AI company did not accept the saved key." : "No AI is connected yet.";
  }
  return "The AI could not answer.";
}

export async function POST(request: Request) {
  // Browsers always send this header, so another site cannot spend the AI allowance.
  if (!isSameOrigin(request)) return refuse(403, "Request not allowed.");

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return refuse(413, "This conversation is too long. Start a new one.");
  let body: Record<string, unknown>;
  try {
    body = z.record(z.string(), z.unknown()).parse(JSON.parse(text));
  } catch {
    return refuse(400, "The request could not be read.");
  }
  const messages = readMessages(body.messages);
  if (!isAgentId(body.agent) || !messages?.length) return refuse(400, "The request could not be read.");

  const access = (await isDemo()) ? await openDemoAccess(body) : await openLiveAccess(request, body.agent);
  if (access instanceof Response) return access;
  const { workspace, data, credentials, finish } = access;

  // 1. Only topics that suit this person's role, narrowed again by the company's own choice.
  const topics = allowedTopics(workspace.role, access.topics);
  if (!canUseAgent(body.agent, topics)) {
    await finish("blocked", "topic", 0);
    return say(
      "Your login does not cover this subject. An owner or administrator can change what your role may ask about.",
    );
  }
  // 2. Obvious attempts to get around the rules stop here.
  const question = messages.findLast(({ role }) => role === "user");
  const stopped = screenQuestion(
    question?.parts.map((part) => part.text ?? "").join(" ") ?? "",
    ["owner", "admin"].includes(workspace.role),
  );
  if (stopped) {
    await finish("blocked", stopped.reason, 0);
    return say(stopped.message);
  }
  // 3. Records are cut down before the AI is involved. It cannot repeat what it was never given.
  const ownEmployeeId = data.employees.find((person) => person.linked_user_id === workspace.user.id)?.id ?? null;
  const safeData = limitData(data, topics, ownEmployeeId);
  // 4. Everything sent to the AI, and every word it writes back, goes through the filter.
  let hidden = 0;
  const guard = createGuard((count) => {
    hidden += count;
  });
  const base: Exclude<LanguageModel, string> = credentials ? createModel(credentials) : gateway(defaultModel());
  const model = wrapLanguageModel({
    model: base as Parameters<typeof wrapLanguageModel>[0]["model"],
    middleware: guard,
  });

  let failed = false;
  return createAgentUIStreamResponse({
    agent: createHrAgent(body.agent, workspace, safeData, { topics, ownEmployeeId, model }),
    uiMessages: messages,
    abortSignal: request.signal,
    // Some models show their working. It has not been through the filter, so it stays on the server.
    sendReasoning: false,
    onError: (error) => {
      failed = true;
      return describeFailure(error, credentials !== null);
    },
    onEnd: () => finish(failed ? "failed" : "answered", null, hidden),
  });
}
