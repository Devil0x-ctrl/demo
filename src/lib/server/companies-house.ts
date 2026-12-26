import "server-only";

import { z } from "zod";

const schema = z.object({
  items: z
    .array(
      z.object({
        title: z.string(),
        company_number: z.string(),
        company_status: z.string().optional(),
        address_snippet: z.string().nullish(),
      }),
    )
    .default([]),
});

export interface CompanyMatch {
  name: string;
  number: string;
  status: string;
  address: string;
}

export async function searchCompanies(key: string, query: string): Promise<{ ok: boolean; companies: CompanyMatch[] }> {
  const url = new URL("https://api.company-information.service.gov.uk/search/companies");
  url.searchParams.set("q", query);
  url.searchParams.set("items_per_page", "8");
  try {
    const response = await fetch(url, {
      // The key is the user name, with an empty password.
      headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { ok: false, companies: [] };
    const { items } = schema.parse(await response.json());
    return {
      ok: true,
      companies: items.map((item) => ({
        name: item.title,
        number: item.company_number,
        status: item.company_status ?? "unknown",
        address: (item.address_snippet ?? "").split(", ").join("\n"),
      })),
    };
  } catch {
    return { ok: false, companies: [] };
  }
}
