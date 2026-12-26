import { bankHolidaySchema } from "@/lib/hr/bank-holidays";

/** The official list, fetched from GOV.UK once a day. It needs no key. */
export async function GET() {
  try {
    const response = await fetch("https://www.gov.uk/bank-holidays.json", {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("GOV.UK did not answer");
    const list = bankHolidaySchema.parse(await response.json());
    const pick = (region: keyof typeof list) => list[region].events.map(({ title, date }) => ({ title, date }));
    return Response.json(
      {
        "england-and-wales": pick("england-and-wales"),
        scotland: pick("scotland"),
        "northern-ireland": pick("northern-ireland"),
      },
      { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
    );
  } catch {
    return Response.json({ message: "Bank holidays could not be loaded." }, { status: 502 });
  }
}
