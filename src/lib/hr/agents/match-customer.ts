import type { Customer } from "../types";

const EXTRA = /\b(?:ltd|limited|llp|plc|the|and|co|company|uk|group|services|mr|mrs|ms|miss|dr)\b/g;
const simple = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(EXTRA, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The customers someone could mean. One result is a sure match. Several means the person has to choose, because an
 * invoice to the wrong customer is worse than one more question.
 */
export function matchCustomers(customers: readonly Customer[], said: string): Customer[] {
  const wanted = simple(said);
  if (!wanted) return [...customers];
  const names = customers.map((row) => ({ row, name: simple(row.name), contact: simple(row.contact_name ?? "") }));
  const exact = names.filter(({ name, contact }) => name === wanted || contact === wanted);
  if (exact.length > 0) return exact.map(({ row }) => row);
  const words = wanted.split(" ").filter((word) => word.length > 2);
  return names
    .filter(({ name, contact }) => {
      const has = new Set(`${name} ${contact}`.split(" "));
      return words.length > 0 && words.every((word) => has.has(word));
    })
    .map(({ row }) => row);
}
