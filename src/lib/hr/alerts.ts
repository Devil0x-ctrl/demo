import type { HrTable } from "./types";

/** Alerts that can go to Slack or Teams. They never include names or details, because a channel has many readers. */
export const ALERTS = {
  leave: {
    label: "New leave request",
    text: "A new leave request is waiting for review.",
    path: "/dashboard/hr/leave",
  },
  expense: {
    label: "New expense claim",
    text: "A new expense claim is waiting for review.",
    path: "/dashboard/hr/expenses",
  },
  help_case: {
    label: "New HR question",
    text: "Someone has asked HR a private question.",
    path: "/dashboard/hr/work/help_cases",
  },
  shift_offer: { label: "Shift needs cover", text: "A shift needs cover.", path: "/dashboard/hr/work/shift_offers" },
} as const;

export type AlertId = keyof typeof ALERTS;
export const ALERT_IDS = Object.keys(ALERTS) as AlertId[];

/** The alerts a set of new records should send. The database checks each one again before anything goes out. */
export function findAlerts(table: HrTable, rows: { id: string }[]): { alert: AlertId; recordId: string }[] {
  const matches = (row: { id: string; module?: string; status?: string }): AlertId | null => {
    if (table === "leave_requests" && row.status === "pending") return "leave";
    if (table === "expenses" && row.status === "submitted") return "expense";
    if (table === "people_records" && row.module === "help_cases" && row.status === "new") return "help_case";
    if (table === "people_records" && row.module === "shift_offers" && row.status === "offered") return "shift_offer";
    return null;
  };
  return rows.flatMap((row) => {
    const alert = matches(row);
    return alert ? [{ alert, recordId: row.id }] : [];
  });
}

/** Slack and Microsoft only. A free choice of address would let someone point our server at a private network. */
export function isWebhook(kind: string, value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
  if (kind === "slack") return url.hostname === "hooks.slack.com" && url.pathname.startsWith("/services/");
  return (
    kind === "teams" &&
    /(^|\.)(logic\.azure\.com|api\.powerplatform\.com)$/.test(url.hostname) &&
    url.pathname.includes("/workflows/")
  );
}
