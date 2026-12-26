import { Building, FileSignature, PiggyBank, ReceiptPoundSterling, ShoppingCart, Truck } from "lucide-react";

import { addDays, daysBetween, formatDate, formatMoney } from "../format";
import type { WorkRecord, WorkValues } from "../types";
import { dateCheck, is, num, options, roundPounds, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const TABLE = "finance_records" as const;
const NOTES = { name: "notes", label: "Notes", type: "textarea" } as const;

export const billTotal = (values: WorkValues) => roundPounds(num(values.net) + num(values.vat));

/** Straight-line value today: the cost falls evenly over its life to what it will be worth at the end. */
export function assetValue(values: WorkValues, today: string): number {
  const cost = num(values.cost);
  const years = num(values.life_years);
  const bought = text(values.bought_on);
  if (!bought || years <= 0) return cost;
  const used = Math.min(1, Math.max(0, daysBetween(bought, today) / (years * 365.25)));
  return roundPounds(cost - (cost - Math.min(cost, num(values.end_value))) * used);
}

/** Money promised or spent against a budget. */
export const budgetUsed = (budget: WorkRecord, records: WorkRecord[]) =>
  roundPounds(
    num(budget.data.spent) +
      records
        .filter(
          (row) =>
            row.module === "purchase_requests" &&
            row.parent_id === budget.id &&
            ["approved", "ordered", "received"].includes(row.status),
        )
        .reduce((sum, row) => sum + num(row.data.amount), 0),
  );

/** The last day to say you do not want a contract to carry on. */
export const noticeDeadline = (values: WorkValues) => addDays(text(values.end_date), -num(values.notice_days));

export const FINANCE_MODULES: WorkModule[] = [
  {
    id: "bills",
    table: TABLE,
    access: "finance",
    title: "Bills to pay",
    one: "bill",
    description: "What you owe suppliers. Possible duplicates are caught for you.",
    icon: ReceiptPoundSterling,
    titleLabel: "Supplier's invoice number",
    kindQuestion: "What is the bill for?",
    kinds: options(
      ["goods", "Goods or materials"],
      ["services", "Services"],
      ["rent", "Rent or utilities"],
      ["software", "Software"],
      ["other", "Something else"],
    ),
    parent: { module: "suppliers", label: "Supplier", required: true },
    fields: [
      { name: "net", label: "Amount before VAT (£)", type: "money", required: true, list: true },
      { name: "vat", label: "VAT (£)", type: "money" },
      { name: "bill_date", label: "Bill date", type: "date", required: true },
      { name: "due_on", label: "Pay by", type: "date", required: true, list: true },
      { name: "approved_by", label: "Approved by" },
      { name: "order", label: "Our order number" },
      NOTES,
    ],
    statuses: [
      { value: "received", label: "Received" },
      { value: "approved", label: "Approved to pay" },
      { value: "disputed", label: "Questioned", tone: "bad" },
      { value: "paid", label: "Paid", tone: "good", closed: true },
    ],
    checks: (record, today, _parent, context) => {
      const checks: WorkCheck[] = [dateCheck("Payment", text(record.data.due_on), today)];
      const twin = context?.records.find(
        (row) =>
          row.module === "bills" &&
          row.id !== record.id &&
          row.parent_id === record.parent_id &&
          (row.title.trim().toLowerCase() === record.title.trim().toLowerCase() ||
            (billTotal(row.data) === billTotal(record.data) && row.data.bill_date === record.data.bill_date)),
      );
      if (twin)
        checks.unshift({
          level: "urgent",
          title: "This may be a duplicate",
          detail: `Compare it with ${twin.title} before you pay.`,
        });
      if (record.status === "approved" && !record.data.approved_by)
        checks.push({
          level: "urgent",
          title: "Record who approved it",
          detail: "Someone other than the person paying should check it.",
        });
      if (num(record.data.vat) > roundPounds(num(record.data.net) * 0.2) + 0.02)
        checks.push({ level: "urgent", title: "VAT looks too high", detail: "It is more than 20% of the amount." });
      return checks;
    },
    note: (values) => (billTotal(values) > 0 ? `Total to pay: ${formatMoney(billTotal(values))}.` : null),
    total: { label: "To pay", value: billTotal },
    steps: ["Add the supplier, then the bill.", "Get it approved.", "Mark it paid. Late ones show on your home page."],
  },
  {
    id: "suppliers",
    table: TABLE,
    access: "finance",
    title: "Suppliers",
    one: "supplier",
    description: "Who you buy from, and whether they are safe to pay.",
    icon: Truck,
    titleLabel: "Supplier name",
    kindQuestion: "What do they supply?",
    kinds: options(
      ["goods", "Goods or materials"],
      ["services", "Services"],
      ["subcontractor", "Subcontractor"],
      ["software", "Software"],
    ),
    fields: [
      { name: "contact", label: "Phone or email" },
      { name: "terms", label: "Days to pay", type: "number", max: 365, list: true },
      { name: "bank_checked", label: "Bank details checked by phone?", type: "yesno", required: true, list: true },
      {
        name: "insurance_until",
        label: "Insurance runs out",
        type: "date",
        when: is("kind", "subcontractor", "services"),
        list: true,
      },
      { name: "cis_number", label: "CIS verification number", when: is("kind", "subcontractor") },
      {
        name: "rating",
        label: "How good are they?",
        type: "select",
        options: options(["1", "Poor"], ["2", "OK"], ["3", "Good"]),
      },
      NOTES,
    ],
    statuses: [
      { value: "checking", label: "Being checked" },
      { value: "active", label: "Approved", tone: "good" },
      { value: "stopped", label: "Do not use", tone: "bad", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      if (text(record.data.bank_checked) !== "yes")
        checks.push({
          level: "urgent",
          title: "Check their bank details by phone",
          detail: "Fake bank details are a common fraud. Use a number you already trust.",
        });
      if (record.data.insurance_until)
        checks.push(dateCheck("Supplier insurance", text(record.data.insurance_until), today));
      return checks;
    },
    steps: ["Add the supplier.", "Check their bank details by phone.", "Approve them, then add their bills."],
  },
  {
    id: "purchase_requests",
    table: TABLE,
    access: "finance",
    title: "Purchase requests",
    one: "purchase request",
    description: "Ask before you buy. Each request is checked against its budget.",
    icon: ShoppingCart,
    titleLabel: "What do you want to buy?",
    kindQuestion: "What kind of purchase?",
    kinds: options(
      ["goods", "Goods or materials"],
      ["equipment", "Equipment"],
      ["software", "Software"],
      ["service", "Service"],
    ),
    parent: { module: "budgets", label: "Budget" },
    fields: [
      { name: "amount", label: "Cost before VAT (£)", type: "money", required: true, list: true },
      { name: "requested_by", label: "Asked for by", required: true, list: true },
      { name: "needed_by", label: "Needed by", type: "date", list: true },
      { name: "renews", label: "Does it renew by itself?", type: "yesno", when: is("kind", "software") },
      { name: "why", label: "Why do you need it?", type: "textarea", required: true },
    ],
    statuses: [
      { value: "requested", label: "Waiting for approval" },
      { value: "approved", label: "Approved" },
      { value: "ordered", label: "Ordered" },
      { value: "received", label: "Received", tone: "good", closed: true },
      { value: "refused", label: "Refused", tone: "bad", closed: true },
    ],
    checks: (record, today, parent, context) => {
      const checks: WorkCheck[] = [];
      if (record.status === "requested" && parent && context) {
        const left = roundPounds(num(parent.data.amount) - budgetUsed(parent, context.records));
        checks.push(
          num(record.data.amount) > left
            ? {
                level: "urgent",
                title: "Not enough budget",
                detail: `${formatMoney(left)} is left in ${parent.title}.`,
              }
            : { level: "info", title: "Within budget", detail: `${formatMoney(left)} is left in ${parent.title}.` },
        );
      }
      if (record.data.needed_by) checks.push(dateCheck("Purchase", text(record.data.needed_by), today));
      return checks;
    },
    total: { label: "Requested", value: (values) => num(values.amount) },
    steps: [
      "Say what you need and why.",
      "It is checked against the budget.",
      "Approve it, order it, then mark it received.",
    ],
  },
  {
    id: "budgets",
    table: TABLE,
    access: "finance",
    title: "Budgets",
    one: "budget",
    description: "What you plan to spend, with approved purchases taken off by themselves.",
    icon: PiggyBank,
    titleLabel: "Budget name",
    kindQuestion: "What is it for?",
    kinds: options(["team", "A team"], ["project", "A project"], ["category", "A type of spending"]),
    fields: [
      { name: "amount", label: "Budget (£)", type: "money", required: true, list: true },
      { name: "spent", label: "Already spent outside this app (£)", type: "money" },
      { name: "from", label: "From", type: "date", required: true },
      { name: "to", label: "To", type: "date", required: true, list: true },
      { name: "owner", label: "Who looks after it?", list: true },
    ],
    statuses: [
      { value: "active", label: "Active", tone: "good" },
      { value: "ended", label: "Ended", closed: true },
    ],
    checks: (record, _today, _parent, context) => {
      const used = budgetUsed(record, context?.records ?? []);
      const amount = num(record.data.amount);
      const detail = `${formatMoney(used)} of ${formatMoney(amount)} used.`;
      if (used > amount) return [{ level: "urgent", title: "Over budget", detail }];
      if (used >= amount * 0.8) return [{ level: "soon", title: "Most of the budget is used", detail }];
      return [{ level: "ok", title: "Within budget", detail }];
    },
    total: { label: "Total budgets", value: (values) => num(values.amount) },
    steps: ["Set the amount and dates.", "Link purchase requests to it.", "You are warned at 80%."],
  },
  {
    id: "contracts",
    table: TABLE,
    access: "contracts",
    title: "Contracts",
    one: "contract",
    description: "Every agreement, and the last day you can get out of it.",
    icon: FileSignature,
    titleLabel: "Contract name",
    kindQuestion: "What kind of contract?",
    kinds: options(
      ["customer", "With a customer"],
      ["supplier", "With a supplier"],
      ["lease", "Lease or rent"],
      ["software", "Software or subscription"],
      ["insurance", "Insurance"],
    ),
    fields: [
      { shareWithAi: true, name: "party", label: "Who is it with?", required: true, list: true },
      { name: "yearly_value", label: "Yearly value (£)", type: "money", list: true },
      { name: "start_date", label: "Starts", type: "date" },
      { name: "end_date", label: "Ends or renews", type: "date", required: true, list: true },
      { name: "auto_renews", label: "Does it renew by itself?", type: "yesno", required: true },
      {
        name: "notice_days",
        label: "Days' notice to leave",
        type: "number",
        max: 730,
        when: is("auto_renews", "yes"),
        required: true,
      },
      { name: "reviewed", label: "Read by someone who understands it?", type: "yesno" },
      {
        shareWithAi: true,
        name: "key_terms",
        label: "Important terms",
        type: "textarea",
        help: "Price rises, limits, penalties.",
      },
    ],
    statuses: [
      { value: "drafting", label: "Being written" },
      { value: "agreeing", label: "Being agreed" },
      { value: "active", label: "Signed", tone: "good" },
      { value: "ended", label: "Ended", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      if (record.status === "active") {
        checks.push(
          text(values.auto_renews) === "yes"
            ? dateCheck("Last day to give notice", noticeDeadline(values), today)
            : dateCheck("Contract end", text(values.end_date), today),
        );
      }
      if (record.status !== "active" && text(values.reviewed) !== "yes")
        checks.push({
          level: "soon",
          title: "Get it read before signing",
          detail: "Ask a solicitor if it is large or unusual.",
        });
      return checks;
    },
    note: (values) =>
      text(values.auto_renews) === "yes" && values.end_date && values.notice_days
        ? `Give notice by ${formatDate(noticeDeadline(values))}, or it renews.`
        : null,
    total: { label: "Yearly value", value: (values) => num(values.yearly_value) },
    steps: [
      "Add the contract and its end date.",
      "Enter the notice period.",
      "You are told before it is too late to leave.",
    ],
  },
  {
    id: "fixed_assets",
    table: TABLE,
    access: "finance",
    title: "Business assets",
    one: "asset",
    description: "Vehicles, machines and buildings, and what they are worth today.",
    icon: Building,
    titleLabel: "Asset",
    kindQuestion: "What is it?",
    kinds: options(
      ["vehicle", "Vehicle"],
      ["machinery", "Machinery"],
      ["it", "IT equipment"],
      ["furniture", "Furniture"],
      ["property", "Building"],
    ),
    fields: [
      { name: "cost", label: "What it cost (£)", type: "money", required: true, list: true },
      { name: "bought_on", label: "Bought on", type: "date", required: true, list: true },
      {
        name: "life_years",
        label: "Years you will use it",
        type: "number",
        min: 1,
        max: 100,
        required: true,
        list: true,
      },
      { name: "end_value", label: "Worth at the end (£)", type: "money" },
      { name: "place", label: "Where is it?" },
    ],
    statuses: [
      { value: "in_use", label: "In use", tone: "good" },
      { value: "sold", label: "Sold", closed: true },
      { value: "scrapped", label: "Scrapped", closed: true },
    ],
    checks: (record, today) => [
      {
        level: "info",
        title: `Worth about ${formatMoney(assetValue(record.data, today))} today`,
        detail: "Its cost is spread evenly over its life. Your accountant may use another method.",
      },
    ],
    total: { label: "Original cost", value: (values) => num(values.cost) },
    steps: ["Add what it cost and when.", "Say how long you will use it.", "Its value today is worked out for you."],
  },
];
