import { z } from "zod";

import { isAiProvider, KEY_PATTERN, MODEL_PATTERN } from "@/lib/hr/ai/providers";
import { getPermissions } from "@/lib/hr/permissions";
import { isSameOrigin } from "@/lib/same-origin";
import { checkKey } from "@/lib/server/ai-model";
import { clearDemoKey, readDemoKey, writeDemoKey } from "@/lib/server/demo-ai-key";
import { aiKeyPurpose, canStoreSecrets, sealSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const bodySchema = z.object({
  provider: z.string().refine(isAiProvider, "Choose an AI company."),
  key: z.string().trim().regex(KEY_PATTERN, "That does not look like an API key."),
  /** Left out to check the key and get the list of models. */
  model: z.string().regex(MODEL_PATTERN, "Choose a model.").optional(),
});

/** What is connected. The key itself never leaves the server, not even to the person who added it. */
export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    if (!isSameOrigin(request)) return reply(403, "Request not allowed.");
    const saved = await readDemoKey();
    const connection = saved && {
      id: "demo",
      provider: saved.provider,
      model: saved.model,
      key_hint: saved.key.slice(-4),
      status: "active",
      created_at: new Date().toISOString(),
    };
    return Response.json({ connections: connection ? [connection] : [], canStore: true });
  }
  const session = await openSession(request);
  if (session.refused) return session.refused;
  if (!getPermissions(session.workspace.role).connect) return reply(403, "Your login does not allow this.");
  const { data, error } = await session.supabase
    .from("ai_connections")
    .select("id, provider, model, key_hint, status, created_at")
    .eq("organisation_id", session.workspace.organisation.id);
  if (error) return databaseReply(error);
  return Response.json({ connections: data, canStore: canStoreSecrets() });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply(403, "Request not allowed.");
  const isLive = isSupabaseConfigured();
  const session = isLive ? await openSession(request) : null;
  if (session?.refused) return session.refused;
  if (session?.workspace && !getPermissions(session.workspace.role).connect) {
    return reply(403, "Your login does not allow this.");
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, body.error.issues[0]?.message ?? "Check the form.");
  if (isLive && !canStoreSecrets()) return reply(503, "Add APP_ENCRYPTION_KEY in Vercel first, so keys can be locked.");

  const { key, model } = body.data;
  const provider = body.data.provider as Parameters<typeof checkKey>[0];
  const check = await checkKey(provider, key);
  if (!check.ok) return reply(400, check.message);
  if (!model) return Response.json({ models: check.models });
  if (!check.models.includes(model)) return reply(400, "This key cannot use that model. Choose another.");

  if (!session?.workspace) {
    await writeDemoKey({ provider, model, key });
    return Response.json({ status: "active" });
  }
  const organisationId = session.workspace.organisation.id;
  const { data, error } = await session.supabase.rpc("save_ai_connection", {
    target_org: organisationId,
    new_provider: provider,
    new_model: model,
    new_hint: key.slice(-4),
    new_ciphertext: sealSecret(key, aiKeyPurpose(organisationId, provider)),
  });
  if (error) return databaseReply(error);
  return Response.json({ status: (data as { status: string }).status });
}

/** Approves a key added by IT. */
export async function PATCH(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  const body = z.object({ id: z.uuid() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "The request could not be read.");
  const { error } = await session.supabase.rpc("approve_ai_connection", { target_connection: body.data.id });
  return error ? databaseReply(error) : Response.json({ status: "active" });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) {
    if (!isSameOrigin(request)) return reply(403, "Request not allowed.");
    await clearDemoKey();
    return Response.json({ status: "removed" });
  }
  const session = await openSession(request);
  if (session.refused) return session.refused;
  const body = z.object({ id: z.uuid() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "The request could not be read.");
  const { data, error } = await session.supabase.from("ai_connections").delete().eq("id", body.data.id).select("id");
  if (error) return databaseReply(error);
  return data.length > 0 ? Response.json({ status: "removed" }) : reply(403, "Your login does not allow this.");
}
