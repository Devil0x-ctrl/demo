/** Only allows paths inside this app, so a crafted link cannot send people to another site. */
export function safeRedirectPath(value: string | string[] | null | undefined, fallback = "/dashboard/hr"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  const base = "https://app.invalid";
  try {
    const url = new URL(value, base);
    return url.origin === base ? `${url.pathname}${url.search}` : fallback;
  } catch {
    return fallback;
  }
}
