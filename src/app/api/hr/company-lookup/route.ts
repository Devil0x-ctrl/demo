import { z } from "zod";

import { searchCompanies } from "@/lib/server/companies-house";
import { integrationPurpose, openSecret } from "@/lib/server/secret-box";
import { databaseReply, openSession, reply } from "@/lib/server/session";

export async function POST(request: Request) {
  const session = await openSession(request);
  if (session.refused) return session.refused;
  const body = z.object({ query: z.string().trim().min(2).max(100) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "Type at least two letters.");
  const organisationId = session.workspace.organisation.id;
  const { data, error } = await session.supabase.rpc("get_company_lookup_secret", { target_org: organisationId });
  if (error) return databaseReply(error);
  const key = typeof data === "string" ? openSecret(data, integrationPurpose(organisationId, "companies_house")) : null;
  if (!key) return reply(503, "Companies House is not connected.");
  const { ok, companies } = await searchCompanies(key, body.data.query);
  return ok ? Response.json({ companies }) : reply(502, "Companies House could not be reached. Try again in a minute.");
}
