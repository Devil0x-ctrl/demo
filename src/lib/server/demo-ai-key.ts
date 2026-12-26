import "server-only";

import { cookies } from "next/headers";

import { z } from "zod";

import { isAiProvider, KEY_PATTERN, MODEL_PATTERN } from "@/lib/hr/ai/providers";

import type { AiCredentials } from "./ai-model";

const COOKIE = "hr_ai_key";
const schema = z.object({
  provider: z.string().refine(isAiProvider),
  model: z.string().regex(MODEL_PATTERN),
  key: z.string().regex(KEY_PATTERN),
});

/**
 * The sample site has no database, so a visitor's own key stays in their own browser. Page scripts cannot read
 * this cookie, it is only sent to the AI routes, and it goes when the browser closes.
 */
export async function readDemoKey(): Promise<AiCredentials | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  try {
    return schema.parse(JSON.parse(value)) as AiCredentials;
  } catch {
    return null;
  }
}

export async function writeDemoKey(credentials: AiCredentials) {
  (await cookies()).set(COOKIE, JSON.stringify(credentials), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api/hr",
  });
}

export async function clearDemoKey() {
  (await cookies()).set(COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/api/hr", maxAge: 0 });
}
