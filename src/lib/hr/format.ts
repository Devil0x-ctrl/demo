const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const gbpWhole = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export const formatMoney = (value: number) => gbp.format(value);
export const formatMoneyWhole = (value: number) => gbpWhole.format(value);

/** Calendar date in UK time, as YYYY-MM-DD. */
export function toDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export const todayKey = () => toDateKey(new Date());

/** Adds days to a YYYY-MM-DD date without time zone drift. */
export function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export const weekdayOf = (dateKey: string) => new Date(`${dateKey}T00:00:00Z`).getUTCDay();

export function startOfWeek(dateKey: string): string {
  return addDays(dateKey, -((weekdayOf(dateKey) + 6) % 7));
}

export function formatDate(dateKey: string | null | undefined, options?: Intl.DateTimeFormatOptions): string {
  if (!dateKey) return "—";
  return new Date(`${dateKey.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...(options ?? { day: "numeric", month: "short", year: "numeric" }),
  });
}

export function formatTime(timestamp: string | null): string {
  if (!timestamp) return "—";
  return new Date(timestamp).toLocaleTimeString("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Turns a UK wall-clock date and time into a UTC timestamp, allowing for British Summer Time. */
export function ukTimestamp(dateKey: string, time: string): string {
  const guess = new Date(`${dateKey}T${time}:00Z`);
  const ukHour = new Date(guess.toLocaleString("en-US", { timeZone: "Europe/London" }));
  const utcHour = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (ukHour.getTime() - utcHour.getTime())).toISOString();
}

export function titleCase(value: string): string {
  const text = value.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function downloadCsv(filename: string, rows: (string | number | null)[][]) {
  const cell = (value: string | number | null) => {
    const text = String(value ?? "");
    // A leading formula character would run as a formula when opened in a spreadsheet.
    const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const blob = new Blob([`\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
