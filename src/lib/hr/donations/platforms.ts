export type LinkedKind = "donorbox" | "stripe";
export type ClaimedBy = "us" | "platform";

export interface Platform {
  id: string;
  name: string;
  /** Where the charity finds its donations file on this platform. */
  file: string;
}

/** Every platform can be brought in as a file. Donorbox and Stripe can also be linked with a key. */
export const PLATFORMS: readonly Platform[] = [
  {
    id: "justgiving",
    name: "JustGiving",
    file: "In JustGiving, open Reports, then Donation reports, and download it.",
  },
  { id: "donorbox", name: "Donorbox", file: "In Donorbox, open Donations and export them." },
  { id: "stripe", name: "Stripe", file: "In Stripe, open Payments and choose Export." },
  { id: "cafdonate", name: "CAF Donate", file: "In CAF Donate, open Reports and download your donation details." },
  { id: "enthuse", name: "Enthuse", file: "In Enthuse, open your reports and export the donations." },
  { id: "gofundme", name: "GoFundMe", file: "Open your donations report and use the export icon." },
  { id: "paypal", name: "PayPal", file: "In PayPal, open Activity and download it as a CSV file." },
  { id: "gocardless", name: "GoCardless", file: "In GoCardless, open Payments and export them." },
  { id: "other", name: "Another platform or bank", file: "Any CSV or Excel file with a date and an amount will work." },
];

export const PLATFORM_OPTIONS = PLATFORMS.map(({ id, name }) => ({ value: id, label: name }));

export const platformName = (id: string | number | null | undefined) =>
  id ? (PLATFORMS.find((platform) => platform.id === id)?.name ?? "Another platform or bank") : "Paid directly";

export const LINKED_KINDS: readonly LinkedKind[] = ["donorbox", "stripe"];

/** Gifts are checked again for this long, so money given back later is noticed. */
export const LOOK_BACK_DAYS = 120;
export const FIRST_SYNC_DAYS = 730;
