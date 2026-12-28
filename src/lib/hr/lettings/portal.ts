import { addDays, formatDate, formatMoney } from "../format";
import type { BillingProfile, Customer, WorkRecord, WorkValues } from "../types";
import { needsLandlord, num, REPAIR_DAYS, roundPounds, text } from "../work";

export type PortalKind = "tenant" | "landlord" | "trade";
export type AuthorKind = "staff" | PortalKind;

export interface RecordNote {
  id: string;
  record_id: string;
  author_kind: AuthorKind;
  author_name: string;
  body: string;
  shared_with: PortalKind[];
  link_id?: string | null;
  created_at: string;
}

export interface PortalLink {
  id: string;
  kind: PortalKind;
  record_id: string | null;
  customer_id: string | null;
  token: string;
  expires_at: string;
}

export interface PortalPhoto {
  id: string;
  record_id: string;
  image: string;
}

type Shown = string | number | null | undefined;

export interface PortalRepair {
  id: string;
  title: string;
  status: string;
  property_id: string | null;
  kind: Shown;
  priority: Shown;
  reported_on: Shown;
  fix_by: Shown;
  visit_on: Shown;
  notes: Pick<RecordNote, "author_kind" | "author_name" | "body" | "created_at">[];
  quote?: Shown;
  cost?: Shown;
  paid_by?: Shown;
  landlord_approved?: Shown;
  approved_quote?: Shown;
  needs_answer?: boolean;
  waiting_for_landlord?: boolean;
  job_details?: Shown;
  reported_by?: Shown;
  phone?: Shown;
  access?: Shown;
  photos?: string[];
}

interface PortalBase {
  business: { name: string; phone: string | null; email: string | null };
  name: string | null;
}

export interface TenantPortal extends PortalBase {
  kind: "tenant";
  address: string;
  is_open: boolean;
  rent: Shown;
  gas_checked: Shown;
  electrical_checked: Shown;
  epc_rating: Shown;
  payments: { date: string; amount: number }[];
  visits: { kind: string; date: string; time: Shown }[];
  repairs: PortalRepair[];
}

export interface LandlordPortal extends PortalBase {
  kind: "landlord";
  properties: {
    id: string;
    title: string;
    status: string;
    monthly_rent: Shown;
    gas_checked: Shown;
    electrical_checked: Shown;
    epc_date: Shown;
    tenant: string | null;
  }[];
  repairs: PortalRepair[];
  money: {
    id: string;
    title: string;
    property_id: string;
    kind: string;
    date: string;
    amount: number;
    fee_vat: Shown;
  }[];
}

export interface TradePortal extends PortalBase {
  kind: "trade";
  address: string;
  repair: PortalRepair;
}

export type Portal = TenantPortal | LandlordPortal | TradePortal;

export type PortalAction = "report" | "message" | "approve" | "quote" | "book" | "done" | "confirm";

export interface PortalAnswer {
  title?: string;
  kind?: string;
  priority?: string;
  phone?: string;
  access?: string;
  photos?: string[];
  message?: string;
  amount?: number;
  date?: string;
  yes?: boolean;
}

export const JPEG = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_LENGTH = 450_000;

/*
  Everything below runs only in the demo, where there is no database. It follows the same rules as get_portal and
  portal_act in the database, and a test compares the two.
*/

export interface PortalSource {
  records: WorkRecord[];
  customers: Customer[];
  billing: BillingProfile | undefined;
  company: string;
  notes: RecordNote[];
  photos: PortalPhoto[];
}

const shown = (value: Shown) => value ?? null;

const waitsForLandlord = (repair: WorkRecord, records: WorkRecord[]) =>
  needsLandlord(repair.data, num(records.find((row) => row.id === repair.parent_id)?.data.spend_limit));

function showRepair(repair: WorkRecord, reader: PortalKind, source: PortalSource): PortalRepair {
  const { data } = repair;
  return {
    id: repair.id,
    title: repair.title,
    status: repair.status,
    property_id: repair.parent_id,
    kind: shown(data.kind),
    priority: shown(data.priority),
    reported_on: shown(data.reported_on),
    fix_by: shown(data.fix_by),
    visit_on: shown(data.visit_on),
    notes: source.notes
      .filter((note) => note.record_id === repair.id && note.shared_with.includes(reader))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ author_kind, author_name, body, created_at }) => ({ author_kind, author_name, body, created_at })),
    ...(reader === "landlord" && {
      quote: shown(data.quote),
      cost: shown(data.cost),
      paid_by: shown(data.paid_by),
      landlord_approved: shown(data.landlord_approved),
      approved_quote: shown(data.approved_quote),
    }),
    ...(reader === "trade" && {
      quote: shown(data.quote),
      cost: shown(data.cost),
      job_details: shown(data.job_details),
      reported_by: shown(data.reported_by),
      phone: shown(data.phone),
      access: shown(data.access),
      photos: source.photos.filter((photo) => photo.record_id === repair.id).map((photo) => photo.image),
    }),
  };
}

const tradeName = (repair: WorkRecord, records: WorkRecord[]) =>
  records.find((row) => row.module === "trades" && row.id === repair.data.trade)?.title ??
  (text(repair.data.contractor) || null);

const isTheirs = (repair: WorkRecord, tenancy: WorkRecord) =>
  text(repair.data.reported_on) >= text(tenancy.data.start_date);

export function buildPortal(link: PortalLink, source: PortalSource): Portal | null {
  const { records, customers, billing, company, notes } = source;
  const business = {
    name: billing?.business_name ?? company,
    phone: billing?.phone ?? null,
    email: billing?.email ?? null,
  };
  if (link.kind === "landlord") {
    const customer = customers.find((row) => row.id === link.customer_id);
    if (!customer) return null;
    const homes = records.filter((row) => row.module === "properties" && row.customer_id === customer.id);
    const ids = new Set(homes.map((row) => row.id));
    const isInside = (row: WorkRecord) => row.parent_id !== null && ids.has(row.parent_id);
    return {
      kind: "landlord",
      business,
      name: customer.contact_name ?? customer.name,
      properties: homes
        .filter((row) => row.status !== "off_market")
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((row) => ({
          id: row.id,
          title: row.title,
          status: row.status,
          monthly_rent: shown(row.data.monthly_rent),
          gas_checked: row.data.has_gas === "yes" ? shown(row.data.gas_checked) : null,
          electrical_checked: shown(row.data.electrical_checked),
          epc_date: shown(row.data.epc_date),
          tenant:
            records.find(
              (other) =>
                other.module === "tenancies" &&
                other.parent_id === row.id &&
                ["active", "notice"].includes(other.status),
            )?.title ?? null,
        })),
      repairs: records
        .filter((row) => row.module === "repairs" && isInside(row))
        .slice(0, 50)
        .map((row) => ({ ...showRepair(row, "landlord", source), needs_answer: waitsForLandlord(row, records) })),
      money: records
        .filter(
          (row) =>
            row.module === "client_money" &&
            isInside(row) &&
            !["deposit_in", "deposit_out"].includes(text(row.data.kind)),
        )
        .sort((a, b) => text(a.data.date).localeCompare(text(b.data.date)))
        .map((row) => ({
          id: row.id,
          title: row.title,
          property_id: row.parent_id ?? "",
          kind: text(row.data.kind),
          date: text(row.data.date),
          amount: num(row.data.amount),
          fee_vat: shown(row.data.fee_vat),
        })),
    };
  }
  const main = records.find((row) => row.id === link.record_id);
  const home = records.find((row) => row.id === main?.parent_id);
  if (!main || !home) return null;
  if (link.kind === "trade") {
    return {
      kind: "trade",
      business,
      address: home.title,
      name: tradeName(main, records),
      repair: { ...showRepair(main, "trade", source), waiting_for_landlord: waitsForLandlord(main, records) },
    };
  }
  return {
    kind: "tenant",
    business,
    address: home.title,
    name: main.title,
    is_open: main.status !== "ended",
    rent: shown(main.data.monthly_rent),
    gas_checked: home.data.has_gas === "yes" ? shown(home.data.gas_checked) : null,
    electrical_checked: shown(home.data.electrical_checked),
    epc_rating: shown(home.data.epc_rating),
    payments: records
      .filter((row) => row.module === "client_money" && row.data.kind === "rent_in" && row.data.tenancy === main.id)
      .sort((a, b) => text(b.data.date).localeCompare(text(a.data.date)))
      .slice(0, 12)
      .map((row) => ({ date: text(row.data.date), amount: num(row.data.amount) })),
    visits: records
      .filter(
        (row) =>
          row.module === "inspections" &&
          row.parent_id === home.id &&
          row.status === "booked" &&
          (!row.data.tenancy || row.data.tenancy === main.id),
      )
      .sort((a, b) => text(a.data.date).localeCompare(text(b.data.date)))
      .map((row) => ({ kind: text(row.data.kind), date: text(row.data.date), time: shown(row.data.time) })),
    repairs: records
      .filter(
        (row) =>
          row.module === "repairs" &&
          row.parent_id === home.id &&
          isTheirs(row, main) &&
          (main.status !== "ended" || notes.some((note) => note.record_id === row.id && note.link_id === link.id)),
      )
      .slice(0, 30)
      .map((row) => showRepair(row, "tenant", source)),
  };
}

export interface PortalChange {
  /** A new repair, or the new details of the one that changed. */
  created?: { title: string; status: string; parent_id: string; data: WorkValues };
  updated?: { id: string; status: string; data: WorkValues };
  photos: string[];
  note: { record_id: string | null; author_name: string; body: string };
}

const KINDS = ["heating", "plumbing", "electrical", "damp", "appliance", "security", "other"];
const stop = (message: string): never => {
  throw new Error(message);
};

/** Works out what one press on a private page changes. Throws a message for the person when it is not allowed. */
export function portalChange(
  link: PortalLink,
  source: PortalSource,
  action: PortalAction,
  target: string | null,
  answer: PortalAnswer,
  today: string,
): PortalChange {
  const { records, customers } = source;
  const words = (answer.message ?? "").trim();
  if (words.length > 2000) stop("Keep the message under 2,000 characters.");
  const tenancy = link.kind === "tenant" ? records.find((row) => row.id === link.record_id) : undefined;

  if (action === "report") {
    if (!tenancy?.parent_id || tenancy.status === "ended") return stop("Repairs cannot be reported here.");
    const title = (answer.title ?? "").trim();
    const { kind = "", priority = "", photos = [] } = answer;
    if (title.length < 3 || title.length > 200) stop("Say what is wrong.");
    if (!KINDS.includes(kind) || !(priority in REPAIR_DAYS)) stop("Choose what needs fixing and how urgent it is.");
    if (photos.length > MAX_PHOTOS) stop("Add up to 3 photos.");
    if (photos.some((photo) => photo.length > MAX_PHOTO_LENGTH || !JPEG.test(photo)))
      stop("One of the photos cannot be used.");
    const data: WorkValues = {
      kind,
      priority,
      reported_on: today,
      fix_by: addDays(today, REPAIR_DAYS[priority]),
      reported_by: tenancy.title,
    };
    if (answer.phone?.trim()) data.phone = answer.phone.trim();
    if (answer.access?.trim()) data.access = answer.access.trim();
    if (words) data.job_details = words;
    return {
      created: { title, status: "reported", parent_id: tenancy.parent_id, data },
      photos,
      note: { record_id: null, author_name: tenancy.title, body: words || "Reported this problem." },
    };
  }

  const repair = records.find((row) => row.id === target && row.module === "repairs");
  const home = records.find((row) => row.id === repair?.parent_id);
  const isAllowed =
    repair &&
    ((link.kind === "trade" && repair.id === link.record_id) ||
      (tenancy && tenancy.status !== "ended" && repair.parent_id === tenancy.parent_id && isTheirs(repair, tenancy)) ||
      (link.kind === "landlord" && home?.module === "properties" && home.customer_id === link.customer_id));
  if (!repair || !isAllowed) return stop("That repair was not found.");
  const customer = customers.find((row) => row.id === link.customer_id);
  const who = {
    tenant: tenancy?.title,
    landlord: customer?.contact_name ?? customer?.name,
    trade: tradeName(repair, records) ?? "Tradesperson",
  }[link.kind] as string;

  let changes: WorkValues = {};
  let status: string | null = null;
  let said = words;
  const waits = waitsForLandlord(repair, records);
  const amount = answer.amount === undefined ? Number.NaN : roundPounds(answer.amount);
  if (action === "message") {
    if (!words) stop("Write a message first.");
  } else if (repair.status === "completed") stop("This repair is already finished.");
  else if (action === "approve" && link.kind === "landlord") {
    if (!waits) stop("This quote is not waiting for an answer.");
    const quote = num(repair.data.quote);
    if (answer.amount !== quote) stop("The price has changed. Reload the page to see it.");
    if (answer.yes) changes = { landlord_approved: today, approved_quote: quote };
    said = `${answer.yes ? "Agreed" : "Did not agree"} the quote of ${formatMoney(quote)}.`;
  } else if (action === "quote" && link.kind === "trade" && repair.status !== "done") {
    if (!(amount > 0 && amount <= 1_000_000)) stop("Enter your price.");
    changes = { quote: amount };
    status = "quoted";
    said = `Quoted ${formatMoney(amount)}.`;
  } else if (action === "book" && link.kind === "trade" && repair.status !== "done") {
    if (waits) stop("The price is still waiting to be agreed.");
    const date = answer.date ?? "";
    if (date < today || date > addDays(today, 365)) stop("Choose a date from today.");
    changes = { visit_on: date };
    status = "booked";
    said = `Booked a visit for ${formatDate(date, { day: "numeric", month: "long", year: "numeric" })}.`;
  } else if (action === "done" && link.kind === "trade" && repair.status !== "done") {
    if (waits) stop("The price is still waiting to be agreed.");
    if (!(amount >= 0 && amount <= 1_000_000)) stop("Enter the final cost.");
    changes = { cost: amount };
    status = "done";
    said = `Finished the work. Final cost ${formatMoney(amount)}.`;
  } else if (action === "confirm" && link.kind === "tenant" && repair.status === "done") {
    status = answer.yes ? "completed" : "booked";
    said = answer.yes ? "Confirmed that it is fixed." : "Said that it is not fixed yet.";
  } else stop("That cannot be done now. Reload the page.");

  if (action !== "message" && words) said = `${said} ${words}`;
  const isChanged = Object.keys(changes).length > 0 || status !== null;
  return {
    ...(isChanged && {
      updated: { id: repair.id, status: status ?? repair.status, data: { ...repair.data, ...changes } },
    }),
    photos: [],
    note: { record_id: repair.id, author_name: who, body: said.slice(0, 2000) },
  };
}

/** The words each side sees for a stage, which are simpler than the ones the team uses. */
export const REPAIR_STAGES: Record<string, string> = {
  reported: "Reported",
  quoted: "Getting a price",
  booked: "Booked in",
  done: "Work done",
  completed: "Fixed",
};
