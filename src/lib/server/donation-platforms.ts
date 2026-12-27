import "server-only";

import type { ClaimedBy, LinkedKind } from "@/lib/hr/donations/platforms";
import { buildDonation, type DonationInput, readAmount, readDate } from "@/lib/hr/donations/read";
import { toDateKey } from "@/lib/hr/format";

/** Donorbox needs a login email as well as its key. Both are kept together, locked. */
export const joinSecret = (kind: LinkedKind, login: string, key: string) =>
  kind === "donorbox" ? `${login}\n${key}` : key;

export interface DonationPage {
  donations: DonationInput[];
  skipped: number;
  /** Where to carry on from, or null at the end. */
  next: string | null;
}

export type PageResult = { ok: true; page: DonationPage } | { ok: false; message: string };

const NAMES: Record<LinkedKind, string> = { donorbox: "Donorbox", stripe: "Stripe" };

/** The addresses are fixed here, so a saved key can only ever be sent to the platform it belongs to. */
async function getJson(kind: LinkedKind, url: URL, authorization: string) {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: authorization, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, message: `${NAMES[kind]} did not answer. Try again in a few minutes.` } as const;
  }
  if (response.status === 401 || response.status === 403) {
    return {
      ok: false,
      message:
        kind === "stripe"
          ? "Stripe did not accept this key. It needs read access to Charges and Balance transactions."
          : "Donorbox did not accept these details. Check the login email, the key and that your plan includes the API.",
    } as const;
  }
  if (response.status === 429) return { ok: false, message: `${NAMES[kind]} is busy. Try again in a minute.` } as const;
  const body: unknown = response.ok ? await response.json().catch(() => null) : null;
  if (body === null) return { ok: false, message: `${NAMES[kind]} sent something that could not be read.` } as const;
  return { ok: true, body } as const;
}

type Loose = Record<string, unknown>;
const object = (value: unknown): Loose => (value !== null && typeof value === "object" ? (value as Loose) : {});
const string = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, 300) : "";
const pence = (value: unknown) => (typeof value === "number" ? Math.round(value) / 100 : 0);

export function fromStripe(value: unknown, claimedBy: ClaimedBy): DonationInput | null {
  const charge = object(value);
  const amount = pence(charge.amount);
  const id = string(charge.id);
  if (charge.paid !== true || charge.status !== "succeeded" || charge.captured === false) return null;
  if (charge.currency !== "gbp" || amount <= 0 || !id || typeof charge.created !== "number") return null;
  const billing = object(charge.billing_details);
  const address = object(billing.address);
  const balance = object(charge.balance_transaction);
  return buildDonation(
    {
      amount,
      date: toDateKey(new Date(charge.created * 1000)),
      name: string(billing.name),
      id,
      paymentId: id,
      email: string(billing.email) || string(charge.receipt_email),
      address: string(address.line1),
      postcode: string(address.postal_code),
      campaign: string(charge.description),
      fee: balance.currency === "gbp" ? pence(balance.fee) : null,
      refunded: pence(charge.amount_refunded),
    },
    "stripe",
    claimedBy,
  );
}

export function fromDonorbox(value: unknown, claimedBy: ClaimedBy): DonationInput | null {
  const gift = object(value);
  const isPounds = string(gift.currency).toLowerCase() === "gbp";
  const isConverted = !isPounds && string(gift.converted_currency).toLowerCase() === "gbp";
  if (!isPounds && !isConverted) return null;
  const amount = readAmount(string(isPounds ? gift.amount : gift.converted_amount));
  const date = readDate(string(gift.donation_date));
  const id = string(gift.id);
  const status = string(gift.status).toLowerCase();
  if (!amount || amount <= 0 || !date || !id || /fail|cancel|pending|declin/.test(status)) return null;
  const donor = object(gift.donor);
  const returned = isPounds ? readAmount(string(gift.amount_refunded)) : null;
  const isAnonymous = gift.anonymous_donation === true && !string(donor.name);
  return buildDonation(
    {
      amount,
      date,
      name: isAnonymous
        ? "Anonymous"
        : string(donor.name) || `${string(donor.first_name)} ${string(donor.last_name)}`.trim(),
      id,
      paymentId: string(gift.stripe_charge_id) || string(gift.paypal_transaction_id),
      email: string(donor.email),
      address: string(donor.address) || string(gift.address),
      postcode: string(donor.zip_code) || string(gift.zip_code),
      giftAid: gift.gift_aid === true,
      campaign: string(object(gift.campaign).name),
      fee: isPounds ? readAmount(string(gift.processing_fee)) : null,
      refunded: returned,
      isRefunded: status === "refunded",
      frequency: gift.recurring === true ? "monthly" : null,
      company: string(gift.donating_company),
    },
    "donorbox",
    claimedBy,
  );
}

const PAGE_SIZE = 100;

/** One page of gifts since a day. `cursor` is what the page before returned. */
export async function fetchDonationPage(
  kind: LinkedKind,
  secret: string,
  since: string,
  claimedBy: ClaimedBy,
  cursor: string | null,
  size = PAGE_SIZE,
): Promise<PageResult> {
  if (kind === "stripe") {
    const url = new URL("https://api.stripe.com/v1/charges");
    url.searchParams.set("limit", String(size));
    url.searchParams.set("created[gte]", String(Date.parse(`${since}T00:00:00Z`) / 1000));
    url.searchParams.set("expand[]", "data.balance_transaction");
    if (cursor) url.searchParams.set("starting_after", cursor);
    const result = await getJson(kind, url, `Bearer ${secret}`);
    if (!result.ok) return result;
    const body = object(result.body);
    const rows = Array.isArray(body.data) ? body.data : [];
    const donations = rows.map((row) => fromStripe(row, claimedBy)).filter((row) => row !== null);
    const last = string(object(rows.at(-1)).id);
    return {
      ok: true,
      page: { donations, skipped: rows.length - donations.length, next: body.has_more === true && last ? last : null },
    };
  }
  const page = cursor ? Number(cursor) : 1;
  const url = new URL("https://donorbox.org/api/v1/donations");
  url.searchParams.set("page", String(page));
  url.searchParams.set("per_page", String(size));
  url.searchParams.set("date_from", since);
  url.searchParams.set("order", "asc");
  const [login, key] = secret.split("\n");
  const result = await getJson(kind, url, `Basic ${Buffer.from(`${login}:${key}`).toString("base64")}`);
  if (!result.ok) return result;
  if (!Array.isArray(result.body)) return { ok: false, message: "Donorbox sent something that could not be read." };
  const donations = result.body.map((row) => fromDonorbox(row, claimedBy)).filter((row) => row !== null);
  return {
    ok: true,
    page: {
      donations,
      skipped: result.body.length - donations.length,
      next: result.body.length === size ? String(page + 1) : null,
    },
  };
}
