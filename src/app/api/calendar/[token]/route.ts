import { buildCalendar, type CalendarEvent } from "@/lib/hr/ics";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const missing = () => new Response("Not found", { status: 404 });

/** Calendar apps have no login, so the long private link is the key. It stops working when someone loses access. */
export async function GET(_request: Request, { params }: RouteContext<"/api/calendar/[token]">) {
  const token = (await params).token.replace(/\.ics$/, "");
  if (!isSupabaseConfigured() || !/^[0-9a-f]{64}$/.test(token)) return missing();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_calendar_feed", { token });
  if (error) return new Response("Try again later", { status: 503 });
  if (!data) return missing();
  const { name, events } = data as { name: string; events: CalendarEvent[] };
  return new Response(buildCalendar(name, events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="calendar.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
