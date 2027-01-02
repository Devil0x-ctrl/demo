import { addDays, toDateKey } from "../format";
import type { WorkValues } from "../types";
import type { ClaimedBy } from "./platforms";

export type Cell = string | number | boolean | Date | null;

/** One gift, ready to save. */
export interface DonationInput {
  title: string;
  status: "received" | "refunded";
  external_ref: string;
  payment_ref: string | null;
  data: WorkValues;
}

/** The parts of a gift that a file can hold, with the headings platforms use for them. */
export const COLUMNS = {
  amount: {
    label: "Amount",
    names: [
      "donation amount",
      "amount",
      "gross amount",
      "gross",
      "total amount",
      "value",
      "donation value",
      "converted amount",
    ],
  },
  date: {
    label: "Date",
    names: [
      "donation date",
      "date",
      "received on",
      "created utc",
      "created",
      "date received",
      "payment date",
      "transaction date",
      "date time",
      "donated at",
      "created at",
      "charge date",
    ],
  },
  name: {
    label: "Donor's full name",
    names: [
      "donor name",
      "donor",
      "name",
      "full name",
      "supporter name",
      "supporter",
      "customer name",
      "card name",
      "billing details name",
      "from",
    ],
  },
  first: {
    label: "First name",
    names: [
      "donor first name",
      "donor firstname",
      "first name",
      "firstname",
      "forename",
      "supporter first name",
      "given name",
    ],
  },
  last: {
    label: "Last name",
    names: [
      "donor last name",
      "donor lastname",
      "last name",
      "lastname",
      "surname",
      "donor surname",
      "supporter last name",
      "family name",
    ],
  },
  donorTitle: { label: "Title (Mr, Mrs)", names: ["donor title", "title", "salutation"] },
  id: {
    label: "Donation number",
    names: [
      "donation id",
      "donation ref",
      "donation reference",
      "id",
      "transaction id",
      "reference",
      "payment id",
      "transaction reference",
      "receipt id",
    ],
  },
  payment: { label: "Card payment number", names: ["stripe charge id", "charge id", "paypal transaction id"] },
  email: {
    label: "Email",
    names: [
      "donor email",
      "email",
      "email address",
      "donor email address",
      "supporter email",
      "customer email",
      "from email address",
    ],
  },
  house: { label: "House name or number", names: ["house name or number", "house number", "house"] },
  address: {
    label: "First line of address",
    names: [
      "donor address line 1",
      "address line 1",
      "address",
      "donor address",
      "address 1",
      "street",
      "line 1",
      "card address line1",
      "billing address",
    ],
  },
  postcode: {
    label: "Postcode",
    names: [
      "donor postcode",
      "postcode",
      "post code",
      "zip code",
      "zip",
      "postal code",
      "donor zip code",
      "donor post code",
    ],
  },
  giftAid: {
    label: "Gift Aid",
    names: [
      "gift aid",
      "giftaid",
      "gift aid eligible",
      "gift aid status",
      "gift aid declaration",
      "is gift aid",
      "donation gift aid status",
      "gift aid claimed",
      "gift aid amount",
    ],
  },
  campaign: {
    label: "Campaign or page",
    names: [
      "campaign",
      "campaign name",
      "fundraising page title",
      "page title",
      "fundraising page name",
      "event name",
      "appeal name",
      "appeal",
      "designation",
    ],
  },
  fee: { label: "Fees", names: ["processing fee", "fee", "fees", "total fees", "platform fee", "transaction fee"] },
  refunded: { label: "Money given back", names: ["amount refunded", "refunded amount", "refund amount"] },
  status: { label: "Status", names: ["status", "donation status", "payment status", "state"] },
  frequency: {
    label: "Regular gift",
    names: [
      "frequency",
      "recurring",
      "donation type",
      "regular",
      "recurring donation",
      "interval",
      "payment frequency",
    ],
  },
  company: {
    label: "Company",
    names: ["donating company", "company", "company name", "organisation", "organization", "business name"],
  },
  currency: { label: "Currency", names: ["currency", "converted currency", "donation currency", "currency code"] },
} as const satisfies Record<string, { label: string; names: readonly string[] }>;

export type ColumnKey = keyof typeof COLUMNS;
/** Which column of the file holds each part. */
export type Mapping = Partial<Record<ColumnKey, number>>;
export const COLUMN_KEYS = Object.keys(COLUMNS) as ColumnKey[];

const MAX_CELL = 1000;
export const clean = (value: Cell | undefined): string =>
  value === null || value === undefined
    ? ""
    : value instanceof Date
      ? value.toISOString()
      : String(value)
          // Control characters have no place in a name or a reference.
          .replace(/[\p{Cc}\p{Cf}]+/gu, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, MAX_CELL);

/** "DonorFirstName", "donor_first_name" and "Donor First Name (£)" all become "donor first name". */
export const plainHeading = (heading: string) =>
  heading
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(gbp|utc)$/, "")
    .trim();

/** Matches headings to the parts of a gift. The first name in each list is the best match. */
export function guessMapping(headings: string[]): Mapping {
  const plain = headings.map(plainHeading);
  const taken = new Set<number>();
  const mapping: Mapping = {};
  for (const key of COLUMN_KEYS) {
    for (const name of COLUMNS[key].names) {
      const index = plain.findIndex((heading, position) => heading === name && !taken.has(position));
      if (index >= 0) {
        mapping[key] = index;
        taken.add(index);
        break;
      }
    }
  }
  return mapping;
}

/** Reads CSV text, including quoted commas and line breaks. Works out whether commas, semicolons or tabs are used. */
export function parseCsv(source: string): string[][] {
  const text = source.replace(/^\uFEFF/, "");
  const firstLine = text.slice(0, text.search(/[\r\n]|$/));
  const separator = [",", ";", "\t"].reduce((best, option) =>
    firstLine.split(option).length > firstLine.split(best).length ? option : best,
  );
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else quoted = false;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

/** Some reports start with a title or a date range. The heading row is the first that names an amount and a date. */
export function findHeadingRow(rows: Cell[][]): number {
  const limit = Math.min(rows.length, 20);
  let best = 0;
  let bestScore = -1;
  for (let index = 0; index < limit; index += 1) {
    const mapping = guessMapping(rows[index].map((cell) => clean(cell)));
    const score =
      Object.keys(mapping).length + (mapping.amount !== undefined ? 5 : 0) + (mapping.date !== undefined ? 5 : 0);
    if (score > bestScore) {
      best = index;
      bestScore = score;
    }
  }
  return best;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function toKey(year: number, month: number, day: number): string | null {
  // Someone who started in "85" began in 1985.
  const full = year < 100 ? year + (year < 50 ? 2000 : 1900) : year;
  const date = new Date(Date.UTC(full, month - 1, day));
  const isReal = date.getUTCMonth() === month - 1 && date.getUTCDate() === day && full >= 1950 && full < 2200;
  return isReal ? date.toISOString().slice(0, 10) : null;
}

/** UK order unless the file shows it uses American dates. */
export function readDate(value: Cell | undefined, monthFirst = false): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  // Days since 1900, which is how spreadsheets keep a date that has lost its format.
  if (typeof value === "number")
    return value > 32_000 && value < 110_000 ? addDays("1899-12-30", Math.floor(value)) : null;
  const text = clean(value);
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(text);
  if (iso) {
    // A full time with its zone is moved to UK time, so a gift just after midnight lands on the right day.
    if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(text)) {
      const moment = new Date(text);
      if (!Number.isNaN(moment.getTime())) return toDateKey(moment);
    }
    return toKey(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }
  const numeric = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/.exec(text);
  if (numeric) {
    const [first, second, year] = numeric.slice(1).map(Number);
    return monthFirst ? toKey(year, first, second) : toKey(year, second, first);
  }
  const words =
    /(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3})[a-z]*\.?,?[\s-]+(\d{4}|\d{2})/i.exec(text) ??
    /()([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})/i.exec(text);
  if (!words) return null;
  const month = MONTHS.indexOf(words[2].toLowerCase()) + 1;
  if (month === 0) return null;
  return words[1] ? toKey(Number(words[3]), month, Number(words[1])) : toKey(Number(words[4]), month, Number(words[3]));
}

/** American files show themselves by a day above 12 in second place. */
export function usesMonthFirst(values: (Cell | undefined)[]): boolean {
  let monthFirst = false;
  for (const value of values) {
    const parts = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2}/.exec(clean(value));
    if (!parts) continue;
    if (Number(parts[1]) > 12) return false;
    if (Number(parts[2]) > 12) monthFirst = true;
  }
  return monthFirst;
}

/** Null when it is not a number. Other currencies are reported by `isForeign`. */
export function readAmount(value: Cell | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
  let text = clean(value).replace(/gbp|£|\s/gi, "");
  if (!text) return null;
  const isNegative = /^\(.*\)$/.test(text) || text.startsWith("-");
  text = text.replace(/^[-+(]+|\)$/g, "");
  // 1.234,50 is how some countries write 1,234.50.
  if (/,\d{1,2}$/.test(text)) text = text.replace(/\./g, "").replace(",", ".");
  else text = text.replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const amount = Math.round(Number(text) * 100) / 100;
  return isNegative ? -amount : amount;
}

const isForeign = (amount: Cell | undefined, currency: string) =>
  (currency !== "" && !/^(gbp|£|pounds?)$/i.test(currency)) || /[$€]|usd|eur/i.test(clean(amount));

const isYes = (value: Cell | undefined) => {
  if (typeof value === "boolean") return value;
  const text = clean(value).toLowerCase();
  if (/^(no|not|un|in)/.test(text)) return false;
  return (
    /^(y|yes|true|eligible|claimed|gift ?aid(ed)?|pending|paid|declared|opted in)\b/.test(text) ||
    (readAmount(value) ?? 0) > 0
  );
};

/** UK postcode in the form HMRC asks for, or null. */
export function ukPostcode(value: string | number | null | undefined): string | null {
  const text = String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(text) ? `${text.slice(0, -3)} ${text.slice(-3)}` : null;
}

/** "12a High Street" gives "12a", "Flat 3, Mill House" gives "Flat 3", and "Rose Cottage, Mill Lane" keeps its name. */
export function houseFrom(address: string): string {
  const text = address.trim();
  const flat = /^(flat|apartment|apt|unit)\s+[\w-]+/i.exec(text);
  if (flat) return flat[0];
  const number = /^\d+\s?[a-z]?(\s?[-/]\s?\d+[a-z]?)?(?=[\s,]|$)/i.exec(text);
  return (number ? number[0] : text.split(",")[0]).trim().slice(0, 40);
}

/** A short fingerprint for gifts that come without a number. */
export function fingerprint(text: string): string {
  let first = 0xdeadbeef;
  let second = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 2654435761);
    second = Math.imul(second ^ code, 1597334677);
  }
  first = Math.imul(first ^ (first >>> 16), 2246822507) ^ Math.imul(second ^ (second >>> 13), 3266489909);
  second = Math.imul(second ^ (second >>> 16), 2246822507) ^ Math.imul(first ^ (first >>> 13), 3266489909);
  return `${(second >>> 0).toString(36)}${(first >>> 0).toString(36)}`;
}

/** What is known about a gift, however it arrived. Turned into a record in one place, so every route follows the same rules. */
export interface RawDonation {
  amount: number;
  date: string;
  name: string;
  donorTitle?: string;
  id?: string;
  paymentId?: string;
  email?: string;
  house?: string;
  address?: string;
  postcode?: string;
  giftAid?: boolean;
  campaign?: string;
  fee?: number | null;
  refunded?: number | null;
  isRefunded?: boolean;
  frequency?: "monthly" | "yearly" | null;
  company?: string;
}

const firstText = (...values: (string | undefined)[]) => values.find(Boolean) ?? "";

export function buildDonation(
  raw: RawDonation,
  platform: string,
  claimedBy: ClaimedBy,
  seen?: Map<string, number>,
): DonationInput {
  const kind = raw.company ? "corporate" : raw.frequency ? "regular" : "one_off";
  const name = firstText(raw.company, raw.name, "Anonymous").slice(0, 200);
  const giftAid = Boolean(raw.giftAid) && kind !== "corporate";
  const returned = Math.max(0, raw.refunded ?? (raw.isRefunded ? raw.amount : 0));
  const kept = Math.max(0, Math.round((raw.amount - returned) * 100) / 100);
  const house = firstText(raw.house, raw.address && houseFrom(raw.address));
  let reference = raw.id;
  if (!reference) {
    // Two people can give the same amount on the same day, so repeats inside one file are counted, not dropped.
    const key = [raw.date, raw.amount, name.toLowerCase(), raw.email?.toLowerCase(), raw.campaign].join("|");
    const count = (seen?.get(key) ?? 0) + 1;
    seen?.set(key, count);
    reference = `x${fingerprint(`${key}|${count}`)}`;
  }
  const details: Record<string, string | number | null | undefined> = {
    kind,
    amount: kept,
    received_on: raw.date,
    frequency: kind === "regular" ? raw.frequency : undefined,
    gift_aid: kind === "corporate" ? undefined : giftAid ? "yes" : "no",
    gift_aid_by: giftAid ? claimedBy : undefined,
    // The donor ticked the box when they gave, so that is the day of the declaration.
    declaration_on: giftAid ? raw.date : undefined,
    platform,
    campaign: raw.campaign,
    fee: raw.fee ? Math.abs(raw.fee) : undefined,
    refunded_amount: returned > 0 ? returned : undefined,
    donor_title: raw.donorTitle?.slice(0, 20),
    email: raw.email?.slice(0, 200),
    house: giftAid ? house : undefined,
    postcode: giftAid ? (ukPostcode(raw.postcode) ?? raw.postcode?.slice(0, 20)) : undefined,
  };
  return {
    title: name,
    status: kept === 0 || raw.isRefunded ? "refunded" : "received",
    external_ref: `${platform}:${reference}`.slice(0, 200),
    payment_ref: raw.paymentId?.slice(0, 200) || null,
    data: Object.fromEntries(
      Object.entries(details).filter(([, value]) => value !== undefined && value !== ""),
    ) as WorkValues,
  };
}

export interface ReadResult {
  donations: DonationInput[];
  /** Rows left out, and why. Row numbers match the file. */
  skipped: { row: number; reason: string }[];
}

interface ReadOptions {
  platform: string;
  claimedBy: ClaimedBy;
  today: string;
  /** The file's row number for the first record. */
  firstRow?: number;
  /** Used when a message has no date of its own. */
  defaultDate?: string;
}

export function readDonations(rows: Cell[][], mapping: Mapping, options: ReadOptions): ReadResult {
  const { platform, claimedBy, today, firstRow = 2, defaultDate } = options;
  const at = (row: Cell[], key: ColumnKey) => (mapping[key] === undefined ? undefined : row[mapping[key]]);
  const monthFirst = usesMonthFirst(rows.map((row) => at(row, "date")));
  const seen = new Map<string, number>();
  /** The gift, or the reason it is left out. */
  const readRow = (row: Cell[]): DonationInput | string => {
    const get = (key: ColumnKey) => clean(at(row, key));
    const status = get("status").toLowerCase();
    if (/fail|cancel|declin|pending|expired|disput|incomplete|requires/.test(status))
      return "The payment did not go through";
    const amountCell = at(row, "amount");
    if (isForeign(amountCell, get("currency"))) return "Not in pounds";
    const amount = readAmount(amountCell);
    if (amount === null) return "No amount";
    if (amount <= 0) return "Not money coming in";
    const date = mapping.date === undefined ? (defaultDate ?? null) : (readDate(at(row, "date"), monthFirst) ?? null);
    if (!date) return "No date that can be read";
    if (date > addDays(today, 1)) return "The date is in the future";
    const frequency = at(row, "frequency");
    const frequencyText = clean(frequency).toLowerCase();
    const isRegular =
      /month|year|annual|week|quarter|recurring|regular|subscription/.test(frequencyText) || isYes(frequency);
    const isOneOff = /^(no|false|one|single|once)|non[- ]?recurring/.test(frequencyText);
    return buildDonation(
      {
        amount,
        date,
        name: get("name") || `${get("first")} ${get("last")}`.trim(),
        donorTitle: get("donorTitle"),
        id: get("id"),
        paymentId: get("payment") || (/^(ch|py)_\w+$/.test(get("id")) ? get("id") : ""),
        email: get("email"),
        house: get("house"),
        address: get("address"),
        postcode: get("postcode"),
        giftAid: isYes(at(row, "giftAid")),
        campaign: get("campaign").slice(0, 200),
        fee: readAmount(at(row, "fee")),
        refunded: readAmount(at(row, "refunded")),
        isRefunded: /^(fully )?refunded|reversed|charged? ?back/.test(status),
        frequency: isRegular && !isOneOff ? (/year|annual/.test(frequencyText) ? "yearly" : "monthly") : null,
        company: get("company"),
      },
      platform,
      claimedBy,
      seen,
    );
  };

  const result: ReadResult = { donations: [], skipped: [] };
  for (const [index, row] of rows.entries()) {
    const read = readRow(row);
    if (typeof read === "string") result.skipped.push({ row: firstRow + index, reason: read });
    else result.donations.push(read);
  }
  return result;
}

/** Turns a message such as {"donor": {"email": "…"}} into headings and one row. */
export function flatten(value: unknown, prefix = "", depth = 0): [heading: string, cell: Cell][] {
  if (value === null || typeof value !== "object") {
    return prefix && ["string", "number", "boolean"].includes(typeof value) ? [[prefix, value as Cell]] : [];
  }
  if (Array.isArray(value) || depth > 3) return [];
  return Object.entries(value)
    .slice(0, 100)
    .flatMap(([key, item]) => flatten(item, prefix ? `${prefix} ${key}` : key, depth + 1));
}
