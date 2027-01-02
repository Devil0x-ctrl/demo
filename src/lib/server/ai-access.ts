import "server-only";

import { z } from "zod";

import { isAiProvider } from "@/lib/hr/ai/providers";
import type { AiCredentials } from "@/lib/server/ai-model";
import { aiKeyPurpose, openSecret } from "@/lib/server/secret-box";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export const LIMIT_MESSAGES: Record<string, string> = {
  role_off: "Your company has switched the AI off for your role. An owner or administrator can change this.",
  daily_limit: "You have reached your AI limit for today. It opens again within 24 hours.",
  monthly_limit:
    "Your company has used this month's AI allowance. It starts again on the 1st. Simple questions about your records still work, and an owner can ask us for more.",
  company_limit: "Your company has used today's AI allowance. It resets tomorrow.",
};

const beginSchema = z.object({
  allowed: z.boolean(),
  reason: z.string().optional(),
  activity: z.string().optional(),
  topics: z.array(z.string()).nullish(),
  connection: z.object({ provider: z.string(), model: z.string(), ciphertext: z.string() }).nullish(),
});

export type Finish = (
  outcome: "answered" | "blocked" | "failed",
  reason: string | null,
  hidden: number,
) => Promise<void>;

export type AiAccess =
  | { ok: true; topics: string[] | null; credentials: AiCredentials | null; finish: Finish }
  /** `isLimit` means a rule stopped it, not a fault. */
  | { ok: false; message: string; isLimit: boolean };

/** Checks the role's rules and limits, notes the use, and unlocks the company's own key. */
export async function beginAi(supabase: Supabase, organisationId: string, helper: string): Promise<AiAccess> {
  const { data, error } = await supabase.rpc("begin_ai_request", { target_org: organisationId, target_helper: helper });
  const begin = beginSchema.safeParse(data);
  if (error || !begin.success) {
    return { ok: false, message: "The assistant is unavailable. Try again shortly.", isLimit: false };
  }
  if (!begin.data.allowed) {
    const message = LIMIT_MESSAGES[begin.data.reason ?? ""] ?? "The assistant is not available to you.";
    return { ok: false, message, isLimit: true };
  }
  const { activity, connection, topics } = begin.data;
  const finish: Finish = async (outcome, reason, hidden) => {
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
      return {
        ok: false,
        message: "Your company's AI key could not be unlocked. Ask IT to add it again.",
        isLimit: false,
      };
    }
    credentials = { provider: connection.provider, model: connection.model, key };
  }
  return { ok: true, topics: topics ?? null, credentials, finish };
}

export function describeFailure(error: unknown, ownKey: boolean): string {
  const message = error instanceof Error ? error.message : "";
  if (/credit|billing|payment|card|quota|insufficient/i.test(message)) {
    return ownKey ? "Your AI account needs credit or a payment method." : "The built-in AI is not available right now.";
  }
  if (/auth|api key|oidc|unauthori/i.test(message)) {
    return ownKey ? "Your AI company did not accept the saved key." : "No AI is connected yet.";
  }
  return "The AI could not answer.";
}
