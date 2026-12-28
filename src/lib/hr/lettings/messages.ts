import { formatDate, formatMoney, todayKey } from "../format";
import type { Customer, WorkRecord } from "../types";
import { num, text } from "../work/helpers";
import { rentAccount } from "./money";

export interface Message {
  id: string;
  /** Who it is for and what it says, for the list of choices. */
  label: string;
  to: string;
  subject: string;
  body: string;
}

interface Context {
  records: WorkRecord[];
  customers: Customer[];
  business: string;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** Ready-written messages for the record someone is looking at. Every one can be changed before it is sent. */
export function messagesFor(record: WorkRecord, { records, customers, business }: Context): Message[] {
  const find = (id: unknown) => records.find((row) => row.id === id);
  const parent = find(record.parent_id);
  const property =
    record.module === "properties" ? record : parent?.module === "tenancies" ? find(parent.parent_id) : parent;
  const landlord = customers.find((row) => row.id === property?.customer_id);
  const tenancy =
    record.module === "tenancies"
      ? record
      : (find(record.data.tenancy) ??
        (parent?.module === "tenancies"
          ? parent
          : records.find(
              (row) =>
                row.module === "tenancies" &&
                row.parent_id === property?.id &&
                ["active", "notice"].includes(row.status),
            )));
  const address = property?.title ?? "the property";
  const sign = `Kind regards,\n${business}`;
  const list: Message[] = [];
  const add = (id: string, label: string, to: unknown, name: string, subject: string, lines: string[]) =>
    list.push({
      id,
      label,
      to: text(to as string),
      subject,
      body: [`Dear ${name || "Sir or Madam"},`, ...lines, sign].join("\n\n"),
    });
  const toTenant = (id: string, label: string, subject: string, lines: string[]) =>
    tenancy && add(id, label, tenancy.data.email, tenancy.title, subject, lines);
  const toLandlord = (id: string, label: string, subject: string, lines: string[]) =>
    landlord && add(id, label, landlord.email, landlord.contact_name ?? landlord.name, subject, lines);

  if (record.module === "tenancies") {
    const account = rentAccount(record, records, todayKey());
    if (account.owed > 0 && account.since) {
      const amount = formatMoney(account.owed);
      if (account.daysLate < 14) {
        toTenant("rent-gentle", "Tenant: friendly rent reminder", `Rent for ${address}`, [
          `We have not received ${amount} of the rent due on ${formatDate(account.since)}. It may have crossed with this message.`,
          "Please send it today, or tell us when to expect it.",
        ]);
      } else {
        toTenant("rent-late", "Tenant: rent is overdue", `Overdue rent for ${address}`, [
          `Your rent account is ${amount} behind. The oldest unpaid rent was due on ${formatDate(account.since)}.`,
          "Please pay it now, or contact us this week so that we can agree a plan. If you are struggling with money, we would rather know early.",
          "Free, private help is available from Citizens Advice, Shelter and StepChange.",
        ]);
      }
      toLandlord("rent-landlord", "Landlord: rent is late", `Rent update for ${address}`, [
        `The rent for ${address} is ${amount} behind. The oldest unpaid rent was due on ${formatDate(account.since)}.`,
        "We have contacted the tenant and will keep you up to date.",
      ]);
    }
    toTenant("welcome", "Tenant: moving in", `Moving in to ${address}`, [
      `Your tenancy at ${address} starts on ${formatDate(text(record.data.start_date))}. The rent is ${formatMoney(num(record.data.monthly_rent))} a month.`,
      "Please bring photo ID when you collect the keys, and read the meters on the day you move in.",
    ]);
  }
  if (record.module === "tenancy_notices" && record.data.kind === "rent_increase") {
    toTenant("increase", "Tenant: new rent", `Rent change for ${address}`, [
      `We are writing about your rent at ${address}. From ${formatDate(text(record.data.starts_on))} it will be ${formatMoney(num(record.data.new_rent))} a month.`,
      "The official notice, Form 4A, is attached. It explains your rights, including how to challenge the new rent.",
    ]);
  }
  if (record.module === "repairs") {
    const trade = find(record.data.trade);
    const visit = text(record.data.visit_on);
    toTenant("repair-tenant", "Tenant: repair update", `Repair at ${address}: ${record.title}`, [
      visit
        ? `Someone will visit on ${formatDate(visit)} to look at this: ${record.title}.`
        : `Thank you for telling us about this: ${record.title}. We are arranging for someone to fix it.`,
      "Please reply if that does not work for you, or if the problem gets worse.",
    ]);
    if (num(record.data.quote) > 0) {
      toLandlord("repair-landlord", "Landlord: approve the cost", `Please approve a repair at ${address}`, [
        `A repair is needed at ${address}: ${record.title}.`,
        `The quote is ${formatMoney(num(record.data.quote))}. Please reply to say if we can go ahead.`,
      ]);
    } else {
      toLandlord("repair-told", "Landlord: repair reported", `Repair at ${address}`, [
        `The tenant has reported a repair at ${address}: ${record.title}.`,
        "We are arranging a quote and will be in touch.",
      ]);
    }
    if (trade) {
      add(
        "repair-trade",
        "Tradesperson: job details",
        trade.data.email,
        trade.title,
        `Job at ${address}: ${record.title}`,
        [
          `Please can you look at this job at ${address}: ${record.title}.`,
          ...(record.data.job_details ? [text(record.data.job_details)] : []),
          `It should be fixed by ${formatDate(text(record.data.fix_by))}. Please tell us your price before you start.`,
        ],
      );
    }
  }
  if (record.module === "inspections") {
    const time = record.data.time ? ` at ${text(record.data.time)}` : "";
    toTenant("visit", "Tenant: visit booked", `Visit to ${address}`, [
      `We would like to visit ${address} on ${formatDate(text(record.data.date), { weekday: "long", day: "numeric", month: "long" })}${time}.`,
      "You do not have to be there. Please tell us if another time suits you better, or if there is anything that needs fixing.",
    ]);
  }
  if (record.module === "applicants") {
    add(
      "applicant",
      "Applicant: homes that fit",
      record.data.email,
      firstName(record.title),
      "Homes that may suit you",
      [
        "Thank you for telling us what you are looking for. We have homes that may suit you.",
        "When would you be free to see them?",
      ],
    );
  }
  if (record.module === "landlord_leads") {
    add(
      "lead",
      "Landlord: after the valuation",
      record.data.email,
      record.title,
      `Letting ${text(record.data.address)}`,
      [
        `Thank you for showing us ${text(record.data.address)}.`,
        ...(num(record.data.our_rent) > 0
          ? [`We suggest a rent of about ${formatMoney(num(record.data.our_rent))} a month.`]
          : []),
        "We would be glad to look after it for you. When would be a good time to talk?",
      ],
    );
  }
  if (record.module === "offers" && landlord) {
    toLandlord("offer", "Landlord: you have an offer", `Offer for ${address}`, [
      `We have an offer of ${formatMoney(num(record.data.rent))} a month for ${address}, to move in on ${formatDate(text(record.data.start_date))}.`,
      ...(record.data.conditions ? [`They asked for: ${text(record.data.conditions)}`] : []),
      "Would you like to accept it?",
    ]);
  }
  return list;
}

const KIND_WORDS: Record<string, string> = {
  flat: "flat",
  house: "house",
  bungalow: "bungalow",
  studio: "studio",
  room: "room in a shared house",
  hmo: "shared house",
  commercial: "commercial unit",
};

/** An advert built only from what is recorded, with the facts tenants must be told before they view. */
export function writeAdvert(property: WorkRecord): { body: string; missing: string[] } {
  const { data, title } = property;
  const kind = KIND_WORDS[text(data.kind)] ?? "home";
  const beds = num(data.bedrooms);
  const furnishing = { furnished: "furnished", part: "part furnished", unfurnished: "unfurnished" }[
    text(data.furnished)
  ];
  const opening = [beds > 0 ? `${beds} bedroom` : "", kind].filter(Boolean).join(" ");
  const bits = text(data.best_bits)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const weekly = Math.floor(((num(data.monthly_rent) * 12) / 52) * 100) / 100;
  const facts = [
    `Rent: ${formatMoney(num(data.monthly_rent))} a month`,
    data.kind === "commercial" ? "" : `Holding deposit: up to ${formatMoney(weekly)}`,
    data.council_tax ? `Council tax: band ${text(data.council_tax).toUpperCase()}` : "",
    data.epc_rating && data.epc_rating !== "exempt" ? `Energy rating: ${text(data.epc_rating).toUpperCase()}` : "",
    data.available_from ? `Available from: ${formatDate(text(data.available_from))}` : "",
    data.pets_ok === "yes" ? "Pets welcome" : "",
  ].filter(Boolean);
  const place = data.area ? ` in ${text(data.area)}` : "";
  const article = /^[aeiou8]|^11|^18/i.test(opening) ? "An" : "A";
  const missing = [
    !data.area && "town or area",
    !data.council_tax && data.kind !== "commercial" && "council tax band",
    !data.epc_rating && "energy rating",
    !data.available_from && "date it is available",
    bits.length === 0 && "best things about it",
  ].filter((item): item is string => Boolean(item));
  return {
    body: [
      `${title}: ${opening} to rent`,
      `${article} ${[furnishing, opening].filter(Boolean).join(" ")} to rent${place}.`,
      ...(bits.length > 0 ? [bits.map((bit) => `• ${bit}`).join("\n")] : []),
      facts.join("\n"),
      "Contact us to book a viewing.",
    ].join("\n\n"),
    missing,
  };
}
