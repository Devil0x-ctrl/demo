import { addDays, daysBetween } from "../format";
import type { WorkRecord, WorkValues } from "../types";
import { addMonths, num, roundPounds, text } from "../work/helpers";

const VAT = 20;
const MAX_MONTHS = 600;

/** Money coming into the client account is counted up, and money leaving it is counted down. */
const DIRECTION: Record<string, 1 | -1> = {
  rent_in: 1,
  landlord_in: 1,
  deposit_in: 1,
  bill_out: -1,
  fee_out: -1,
  tax_out: -1,
  landlord_out: -1,
  refund_out: -1,
  deposit_out: -1,
};
const DEPOSITS = new Set(["deposit_in", "deposit_out"]);

const byModule = (records: WorkRecord[], module: string) => records.filter((row) => row.module === module);
const kindOf = (record: WorkRecord) => text(record.data.kind);
const amountOf = (record: WorkRecord) => num(record.data.amount);
const sum = (records: WorkRecord[], read = amountOf) =>
  roundPounds(records.reduce((total, record) => total + read(record), 0));

/** Money for a home you look after. Tenant-find homes pay their landlord directly. */
export const isManaged = (property: WorkRecord | undefined) =>
  Boolean(property) && property?.data.listing === "rent" && property?.data.service !== "tenant_find";

/** The rent on a given day, allowing for increases that have started. */
export function rentOn(tenancy: WorkRecord, records: WorkRecord[], date: string): number {
  const increase = byModule(records, "tenancy_notices")
    .filter(
      (row) =>
        row.parent_id === tenancy.id &&
        kindOf(row) === "rent_increase" &&
        ["given", "finished"].includes(row.status) &&
        text(row.data.starts_on) <= date,
    )
    .sort((a, b) => text(a.data.starts_on).localeCompare(text(b.data.starts_on)))
    .at(-1);
  return num(increase?.data.new_rent ?? tenancy.data.monthly_rent);
}

export interface RentDue {
  date: string;
  amount: number;
}

/** Every rent day so far. A last month that is not a full one is charged by the day. */
export function rentDues(tenancy: WorkRecord, records: WorkRecord[], today: string): RentDue[] {
  const first = text(tenancy.data.rent_from);
  if (!first) return [];
  const end = text(tenancy.data.end_date);
  const dues: RentDue[] = [];
  for (let month = 0; month < MAX_MONTHS; month += 1) {
    const date = addMonths(first, month);
    if (date > today || (end && date > end)) break;
    const rent = rentOn(tenancy, records, date);
    const next = addMonths(first, month + 1);
    const days = end && end < addDays(next, -1) ? daysBetween(date, end) + 1 : null;
    dues.push({ date, amount: days === null ? rent : Math.min(rent, roundPounds(((rent * 12) / 365) * days)) });
  }
  return dues;
}

export interface RentAccount {
  tenancy: WorkRecord;
  property: WorkRecord | undefined;
  rent: number;
  due: number;
  paid: number;
  /** Above zero when the tenant owes rent, below zero when they have paid ahead. */
  owed: number;
  /** The oldest rent day that is not fully paid. */
  since: string | null;
  daysLate: number;
  nextDue: string | null;
}

export function rentAccount(tenancy: WorkRecord, records: WorkRecord[], today: string): RentAccount {
  const dues = rentDues(tenancy, records, today);
  const money = byModule(records, "client_money").filter((row) => row.data.tenancy === tenancy.id);
  const due = roundPounds(dues.reduce((total, row) => total + row.amount, 0));
  const paid = roundPounds(
    sum(money.filter((row) => kindOf(row) === "rent_in")) - sum(money.filter((row) => kindOf(row) === "refund_out")),
  );
  // Payments clear the oldest rent first.
  let left = paid;
  let since: string | null = null;
  for (const row of dues) {
    left = roundPounds(left - row.amount);
    if (left < 0) {
      since = row.date;
      break;
    }
  }
  const first = text(tenancy.data.rent_from);
  const next = first ? addMonths(first, dues.length) : null;
  const end = text(tenancy.data.end_date);
  return {
    tenancy,
    property: records.find((row) => row.id === tenancy.parent_id),
    rent: rentOn(tenancy, records, today),
    due,
    paid,
    owed: roundPounds(due - paid),
    since,
    daysLate: since ? daysBetween(since, today) : 0,
    nextDue: next && (!end || next <= end) ? next : null,
  };
}

/** Tenancies whose rent is tracked, with the most owed first. */
export const rentAccounts = (records: WorkRecord[], today: string) =>
  byModule(records, "tenancies")
    .filter((row) => row.data.rent_from)
    .map((row) => rentAccount(row, records, today))
    .filter((account) => account.tenancy.status !== "ended" || account.owed !== 0)
    .sort((a, b) => b.owed - a.owed);

/** Your fee on one rent payment, with VAT when you charge it. */
export function feeOn(property: WorkRecord | undefined, amount: number, chargesVat: boolean) {
  const net = isManaged(property) ? roundPounds((amount * num(property?.data.fee_percent)) / 100) : 0;
  const vat = chargesVat ? roundPounds((net * VAT) / 100) : 0;
  return { fee: roundPounds(net + vat), vat };
}

export interface PropertyMoney {
  property: WorkRecord;
  /** The landlord's money in your client account, without deposits. */
  held: number;
  feeDue: number;
  feeVatDue: number;
  taxDue: number;
  /** What the tax was worked out on, saved with the payment so it is never counted twice. */
  taxBase: number;
  billsWaiting: { repair: WorkRecord; amount: number }[];
  reserve: number;
  /** What can be paid to the landlord today. Never below zero. */
  toPay: number;
}

const holdsTax = (values: WorkValues) => values.landlord_abroad === "yes" && values.tax_letter !== "yes";

export function propertyMoney(property: WorkRecord, records: WorkRecord[]): PropertyMoney {
  const money = byModule(records, "client_money").filter((row) => row.parent_id === property.id);
  const of = (kind: string) => money.filter((row) => kindOf(row) === kind);
  const held = sum(
    money.filter((row) => !DEPOSITS.has(kindOf(row))),
    (row) => amountOf(row) * (DIRECTION[kindOf(row)] ?? 0),
  );
  const fees = sum(of("rent_in"), (row) => num(row.data.fee));
  const feeDue = roundPounds(fees - sum(of("fee_out")));
  const feeVatDue = roundPounds(
    sum(of("rent_in"), (row) => num(row.data.fee_vat)) - sum(of("fee_out"), (row) => num(row.data.fee_vat)),
  );
  const paidFor = new Set(of("bill_out").map((row) => row.data.repair));
  const billsWaiting = byModule(records, "repairs")
    .filter(
      (row) =>
        row.parent_id === property.id &&
        row.data.paid_by === "rent" &&
        ["done", "completed"].includes(row.status) &&
        num(row.data.cost) > 0 &&
        !paidFor.has(row.id),
    )
    .map((repair) => ({ repair, amount: num(repair.data.cost) }));
  // Tax is on the rent after fees and bills. A loss is carried forward until rent covers it.
  const base = roundPounds(
    sum(of("rent_in")) -
      sum(of("refund_out")) -
      fees -
      sum(of("bill_out")) -
      sum(of("tax_out"), (row) => num(row.data.tax_base)),
  );
  const taxBase = holdsTax(property.data) ? Math.max(0, base) : 0;
  const taxDue = roundPounds((taxBase * num(property.data.tax_percent)) / 100);
  const reserve = num(property.data.reserve);
  const bills = billsWaiting.reduce((total, bill) => total + bill.amount, 0);
  return {
    property,
    held,
    feeDue,
    feeVatDue,
    taxDue,
    taxBase,
    billsWaiting,
    reserve,
    toPay: Math.max(0, roundPounds(held - Math.max(0, feeDue) - taxDue - bills - reserve)),
  };
}

export const managedMoney = (records: WorkRecord[]) =>
  byModule(records, "properties")
    .filter(
      (row) => isManaged(row) || records.some((other) => other.module === "client_money" && other.parent_id === row.id),
    )
    .map((row) => propertyMoney(row, records));

export interface StatementLine {
  record: WorkRecord;
  moneyIn: number;
  moneyOut: number;
  balance: number;
}

/** What went in and out for one home between two dates, with the balance after each line. Deposits are left out. */
export function statement(property: WorkRecord, records: WorkRecord[], from: string, to: string) {
  const order = ["rent_in", "landlord_in", "bill_out", "refund_out", "fee_out", "tax_out", "landlord_out"];
  const money = byModule(records, "client_money")
    .filter((row) => row.parent_id === property.id && !DEPOSITS.has(kindOf(row)))
    .sort(
      (a, b) =>
        text(a.data.date).localeCompare(text(b.data.date)) || order.indexOf(kindOf(a)) - order.indexOf(kindOf(b)),
    );
  const signed = (row: WorkRecord) => amountOf(row) * (DIRECTION[kindOf(row)] ?? 0);
  const opening = sum(
    money.filter((row) => text(row.data.date) < from),
    signed,
  );
  let balance = opening;
  const lines = money
    .filter((row) => text(row.data.date) >= from && text(row.data.date) <= to)
    .map((record): StatementLine => {
      const change = signed(record);
      balance = roundPounds(balance + change);
      return { record, moneyIn: Math.max(0, change), moneyOut: Math.max(0, -change), balance };
    });
  const total = (kind: string) => sum(lines.map((line) => line.record).filter((row) => kindOf(row) === kind));
  return {
    opening,
    closing: balance,
    lines,
    totals: {
      rent: total("rent_in"),
      bills: total("bill_out"),
      fees: total("fee_out"),
      feeVat: sum(
        lines.map((line) => line.record).filter((row) => kindOf(row) === "fee_out"),
        (row) => num(row.data.fee_vat),
      ),
      tax: total("tax_out"),
      paid: total("landlord_out"),
    },
  };
}

/** What the client account should hold: landlords' money, plus any deposits you still have. */
export function expectedBalance(records: WorkRecord[]) {
  const money = byModule(records, "client_money");
  const signed = (row: WorkRecord) => amountOf(row) * (DIRECTION[kindOf(row)] ?? 0);
  const deposits = sum(
    money.filter((row) => DEPOSITS.has(kindOf(row))),
    signed,
  );
  const landlords = sum(
    money.filter((row) => !DEPOSITS.has(kindOf(row))),
    signed,
  );
  return { landlords, deposits, total: roundPounds(landlords + deposits) };
}

/** Homes where more was paid out than came in. Client money rules never allow this. */
export const overdrawn = (records: WorkRecord[]) =>
  byModule(records, "properties")
    .map((row) => propertyMoney(row, records))
    .filter((row) => row.held < 0);
