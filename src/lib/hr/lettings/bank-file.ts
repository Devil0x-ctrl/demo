import { type Cell, readAmount, readDate } from "../donations/read";
import type { WorkRecord } from "../types";
import { num, text } from "../work/helpers";
import { type RentAccount, rentAccounts } from "./money";

export interface BankLine {
  id: string;
  date: string;
  description: string;
  amount: number;
  match: RentAccount | null;
  /** Why it was matched, or what to do about it. */
  reason: string;
  isKnown: boolean;
}

const HEADINGS = {
  date: /^(transaction |posting |value )?date$/i,
  description: /description|details|reference|narrative|payee|name|memo|counter ?party/i,
  credit: /^(credit|paid in|money in|amount in|credit amount|in)( \(?(£|gbp)\)?)?$/i,
  amount: /^(amount|value|transaction amount)( \(?(£|gbp)\)?)?$/i,
};

const words = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(
      (word) => word.length > 2 && !["and", "the", "ltd", "flat", "road", "street", "miss", "mrs"].includes(word),
    );

/** Finds the tenancy a payment is most likely for: the name first, then the exact rent. */
function findMatch(description: string, amount: number, accounts: RentAccount[]): [RentAccount | null, string] {
  const said = new Set(words(description));
  const named = accounts.filter(({ tenancy }) => {
    const names = words(tenancy.title);
    // Surnames matter most, so the last word of each name must be there.
    return names.length > 0 && names.some((name, index) => said.has(name) && (index === names.length - 1 || index > 0));
  });
  if (named.length === 1) return [named[0], "The name matches"];
  const pool = named.length > 1 ? named : accounts;
  const exact = pool.filter((account) => account.rent === amount || (account.owed > 0 && account.owed === amount));
  if (exact.length === 1)
    return [exact[0], named.length > 1 ? "The name and amount match" : "Only the amount matches, so check it"];
  return [null, "Choose the tenancy"];
}

/** Reads money coming in from a bank statement. Payments going out are left alone. */
export function readBankFile(rows: Cell[][], records: WorkRecord[], today: string): BankLine[] {
  const top = rows.findIndex(
    (row) => row.some((cell) => HEADINGS.date.test(String(cell ?? "").trim())) && row.filter(Boolean).length > 2,
  );
  if (top < 0) throw new Error("No heading called Date was found. Download the statement as a CSV file and try again.");
  const headings = rows[top].map((cell) => String(cell ?? "").trim());
  const column = (pattern: RegExp) => headings.findIndex((heading) => pattern.test(heading));
  const dateAt = column(HEADINGS.date);
  const creditAt = column(HEADINGS.credit);
  const amountAt = creditAt >= 0 ? creditAt : column(HEADINGS.amount);
  if (amountAt < 0) throw new Error("No heading called Amount or Paid in was found in this file.");
  const textAt = headings.flatMap((heading, index) =>
    index !== dateAt && index !== amountAt && HEADINGS.description.test(heading) ? [index] : [],
  );
  const accounts = rentAccounts(records, today);
  const known = new Set(records.filter((row) => row.module === "client_money").map((row) => text(row.data.bank_ref)));
  const seen = new Map<string, number>();
  return rows.slice(top + 1).flatMap((row): BankLine[] => {
    const date = readDate(row[dateAt]);
    const amount = readAmount(row[amountAt]);
    if (!date || amount === null || amount <= 0 || date > today) return [];
    const description = textAt
      .map((index) => String(row[index] ?? "").trim())
      .filter(Boolean)
      .join(" ")
      .slice(0, 200);
    // Two payments can be the same in every way, so each repeat gets its own number.
    const key = `${date}|${amount.toFixed(2)}|${description.toLowerCase()}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    const id = `${key}|${count}`;
    const [match, reason] = findMatch(description, amount, accounts);
    return [{ id, date, description, amount: num(amount.toFixed(2)), match, reason, isKnown: known.has(id) }];
  });
}
