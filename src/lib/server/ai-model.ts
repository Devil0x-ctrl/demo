import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import { z } from "zod";

import { type AiProvider, MODEL_PATTERN } from "@/lib/hr/ai/providers";

export interface AiCredentials {
  provider: AiProvider;
  model: string;
  key: string;
}

const COMPATIBLE = {
  mistral: "https://api.mistral.ai/v1",
  xai: "https://api.x.ai/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
} as const;

export function createModel({ provider, model, key }: AiCredentials): Exclude<LanguageModel, string> {
  if (provider === "anthropic") return createAnthropic({ apiKey: key })(model);
  // The chat endpoint does not keep conversations by default, unlike the newer one.
  if (provider === "openai") return createOpenAI({ apiKey: key }).chat(model);
  if (provider === "google") return createGoogle({ apiKey: key })(model);
  return createOpenAICompatible({ name: provider, apiKey: key, baseURL: COMPATIBLE[provider] })(model);
}

const listSchema = z.object({
  data: z.array(z.object({ id: z.string() })).optional(),
  models: z
    .array(z.object({ name: z.string(), supportedGenerationMethods: z.array(z.string()).optional() }))
    .optional(),
});

/** Models that cannot hold a conversation. */
const NOT_CHAT =
  /embed|whisper|tts|audio|realtime|image|dall-e|moderation|transcribe|sora|video|veo|imagen|guard|ocr|davinci|babbage|aqa|search|instruct-legacy/i;

function listRequest(provider: AiProvider, key: string): [url: string, headers: Record<string, string>] {
  if (provider === "anthropic") {
    return ["https://api.anthropic.com/v1/models?limit=100", { "x-api-key": key, "anthropic-version": "2023-06-01" }];
  }
  if (provider === "google") {
    return ["https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { "x-goog-api-key": key }];
  }
  const base = provider === "openai" ? "https://api.openai.com/v1" : COMPATIBLE[provider];
  return [`${base}/models`, { Authorization: `Bearer ${key}` }];
}

const get = (url: string, headers: Record<string, string>) =>
  fetch(url, { headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });

export type KeyCheck = { ok: true; models: string[] } | { ok: false; message: string };

/** Checks the key with the AI company and returns the models it can use, so nobody has to type a model name. */
export async function checkKey(provider: AiProvider, key: string): Promise<KeyCheck> {
  const [url, headers] = listRequest(provider, key);
  try {
    // OpenRouter lists its models to anyone, so the key itself needs its own check.
    const checks = await Promise.all([
      get(url, headers),
      ...(provider === "openrouter" ? [get(`${COMPATIBLE.openrouter}/key`, headers)] : []),
    ]);
    const refused = checks.find((response) => !response.ok);
    if (refused) {
      return {
        ok: false,
        message: [400, 401, 403].includes(refused.status)
          ? "The AI company did not accept this key. Copy it again, and check it is switched on."
          : "The AI company could not check this key right now. Try again in a minute.",
      };
    }
    const list = listSchema.parse(await checks[0].json());
    const models = [
      ...(list.data ?? []).map((model) => model.id),
      ...(list.models ?? [])
        .filter((model) => model.supportedGenerationMethods?.includes("generateContent") ?? true)
        .map((model) => model.name.replace(/^models\//, "")),
    ].filter((model) => MODEL_PATTERN.test(model) && !NOT_CHAT.test(model));
    if (models.length === 0) return { ok: false, message: "This key works, but it cannot use any chat models." };
    return { ok: true, models: [...new Set(models)].slice(0, 400) };
  } catch {
    return { ok: false, message: "The AI company could not be reached. Try again in a minute." };
  }
}
