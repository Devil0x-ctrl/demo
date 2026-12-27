import { buildDonation } from "./donations/read";
import { addDays } from "./format";
import { calculateProposal } from "./proposal";
import { DEFAULT_TERMS, findTemplate } from "./proposal-templates";
import type { Customer, IndustryRecord, InvoiceLine, Proposal, ProposalSeller, WorkValues } from "./types";

const DONORS = [
  ["Amelia Hart", "14 Mill Lane", "LS6 2AB"],
  ["Joseph Okafor", "Flat 2 Albion Court", "M1 4BT"],
  ["Priya Shah", "", ""],
  ["Tom Ellery", "3 Quarry Road", "S10 1AA"],
  ["Lena Frost", "8 Park View", "YO1 7AA"],
  ["Marcus Bell", "27 Station Road", "LS1 4DY"],
  ["Grace Lin", "5 Orchard Close", "HG1 5AH"],
  ["Anonymous", "", ""],
] as const;

/** A year of gifts from several platforms. The same every time, so the sample never jumps about. */
function sampleDonations(today: string): IndustryRecord[] {
  const platforms = ["justgiving", "donorbox", "justgiving", "stripe", "cafdonate", "justgiving", "donorbox"];
  const amounts = [10, 25, 50, 15, 100, 20, 35, 250, 12, 40];
  return Array.from({ length: 66 }, (_, index) => {
    const platform = platforms[index % platforms.length];
    const [name, address, postcode] = DONORS[(index * 5 + Math.floor(index / 7)) % DONORS.length];
    const amount = amounts[(index * 3 + Math.floor(index / 9)) % amounts.length];
    const isNamed = name !== "Anonymous";
    const { payment_ref, ...donation } = buildDonation(
      {
        amount,
        date: addDays(today, -Math.round(3 + index * 5.3)),
        name,
        id: String(41_000 + index),
        email: isNamed ? `${name.toLowerCase().replace(" ", ".")}@example.com` : "",
        address,
        postcode,
        giftAid: isNamed && platform !== "stripe" && index % 4 !== 3,
        campaign: index % 3 === 0 ? "Winter meals" : "Youth club",
        fee: Math.round(amount * 1.9 + 20) / 100,
        refunded: index === 9 ? amount : 0,
        frequency: platform === "donorbox" ? "monthly" : null,
      },
      platform,
      platform === "justgiving" ? "platform" : "us",
    );
    const isClaimed =
      donation.data.gift_aid_by === "us" && index > 34 && donation.status === "received" && Boolean(address);
    return {
      ...donation,
      payment_ref,
      id: `demo-gift-${index}`,
      module: "donations",
      status: isClaimed ? "claimed" : donation.status,
      customer_id: null,
      parent_id: null,
    };
  });
}

/** Made-up customers and records for each industry, so the sample workspace is never empty. */
export function createDemoWork(today: string, seller: ProposalSeller) {
  const day = (offset: number) => addDays(today, offset);

  const customer = (id: string, name: string, contact: string): Customer => ({
    id,
    name,
    contact_name: contact,
    email: `${id}@example.com`,
    address: "1 Station Street\nLeeds\nLS1 0AA",
    vat_number: null,
  });
  const customers = [
    customer("demo-landlord", "Priya Nair", "Priya Nair"),
    customer("demo-homeowner", "Sam Holloway", "Sam Holloway"),
    customer("demo-client", "Northfield Developments Ltd", "Alex Grant"),
  ];

  const record = (
    id: string,
    module: string,
    title: string,
    status: string,
    data: WorkValues,
    links: { customer_id?: string; parent_id?: string } = {},
  ): IndustryRecord => ({
    id: `demo-${id}`,
    module,
    title,
    status,
    customer_id: links.customer_id ?? null,
    parent_id: links.parent_id ? `demo-${links.parent_id}` : null,
    data,
  });
  const landlord = { customer_id: "demo-landlord" };
  const homeowner = { customer_id: "demo-homeowner" };
  const client = { customer_id: "demo-client" };

  const industry_records: IndustryRecord[] = [
    record(
      "property-1",
      "properties",
      "Flat 2, 14 Mill Road",
      "let",
      {
        kind: "flat",
        listing: "rent",
        service: "full_management",
        monthly_rent: 1150,
        fee_percent: 12,
        bedrooms: 2,
        furnished: "part",
        epc_rating: "c",
        epc_date: day(-900),
        has_gas: "yes",
        gas_checked: day(-350),
        electrical_checked: day(-700),
      },
      landlord,
    ),
    record(
      "property-2",
      "properties",
      "8 Albert Terrace",
      "available",
      {
        kind: "house",
        listing: "rent",
        service: "tenant_find",
        monthly_rent: 1400,
        bedrooms: 3,
        furnished: "unfurnished",
        available_from: day(12),
        epc_rating: "d",
        epc_date: day(-2000),
        has_gas: "yes",
        gas_checked: day(-40),
        electrical_checked: day(-300),
      },
      landlord,
    ),
    record(
      "property-3",
      "properties",
      "21 Orchard Close",
      "under_offer",
      { kind: "house", listing: "sale", asking_price: 285000, bedrooms: 3, epc_rating: "c", epc_date: day(-60) },
      homeowner,
    ),
    record(
      "tenancy-1",
      "tenancies",
      "Jo Marlow",
      "active",
      {
        kind: "home",
        monthly_rent: 1150,
        start_date: day(-20),
        deposit: 1300,
        deposit_received: day(-22),
        right_to_rent: day(-25),
      },
      { parent_id: "property-1" },
    ),
    record(
      "viewing-1",
      "viewings",
      "Robin Ellis",
      "booked",
      { kind: "accompanied", date: day(2), time: "17:30", shown_by: "Ada" },
      { parent_id: "property-2" },
    ),
    record(
      "repair-1",
      "repairs",
      "Boiler losing pressure",
      "booked",
      {
        kind: "heating",
        priority: "urgent",
        reported_on: day(-2),
        fix_by: day(1),
        contractor: "Brightwell Heating",
        cost: 140,
      },
      { parent_id: "property-1" },
    ),

    record(
      "project-1",
      "projects",
      "Four homes at Willow Meadow",
      "won",
      {
        kind: "new_build",
        site_address: "Willow Meadow, Leeds",
        contract_value: 640000,
        plots: 4,
        floor_area: 360,
        planning: "granted",
        start_date: day(20),
        end_date: day(260),
        working_days: 160,
        max_workers: 14,
        person_days: 1400,
        more_contractors: "yes",
        principals_appointed: "yes",
        phase_plan: "no",
      },
      client,
    ),
    record(
      "project-2",
      "projects",
      "Kitchen extension, 5 Church Lane",
      "on_site",
      {
        kind: "extension",
        site_address: "5 Church Lane, Leeds",
        contract_value: 48500,
        floor_area: 24,
        planning: "not_needed",
        start_date: day(-15),
        end_date: day(30),
        working_days: 32,
        max_workers: 5,
        more_contractors: "no",
        phase_plan: "yes",
      },
      homeowner,
    ),
    record(
      "project-3",
      "projects",
      "Shop fit-out, High Street",
      "enquiry",
      {
        kind: "fit_out",
        site_address: "40 High Street, Leeds",
        floor_area: 110,
        working_days: 25,
        max_workers: 6,
      },
      client,
    ),
    record(
      "variation-1",
      "variations",
      "Add a roof window",
      "requested",
      { kind: "extra", requested_by: "Sam Holloway", requested_on: day(-3), value: 1350, started: "yes" },
      { parent_id: "project-2" },
    ),
    record(
      "diary-1",
      "site_diary",
      "Roof timbers fitted",
      "logged",
      { kind: "daily", date: day(-1), workers: 4, weather: "Dry, cold" },
      { parent_id: "project-2" },
    ),
    record(
      "safety-1",
      "site_safety",
      "Working at height",
      "done",
      { kind: "risk_assessment", date: day(-16), led_by: "Site manager", review_on: day(14) },
      { parent_id: "project-2" },
    ),

    record(
      "account-1",
      "client_accounts",
      "Northfield Developments Ltd",
      "active",
      {
        kind: "retainer",
        monthly_fee: 650,
        employees: 34,
        hours_included: 8,
        contact: "Alex Grant",
        renewal: day(24),
      },
      client,
    ),
    record(
      "case-1",
      "client_cases",
      "NE-014",
      "open",
      { kind: "absence", opened: day(-9), adviser: "Ada", next_step: "Welfare meeting", next_date: day(3), hours: 2 },
      { parent_id: "account-1" },
    ),
    record(
      "placement-1",
      "placements",
      "Finance assistant",
      "shortlisting",
      { kind: "permanent", salary: 27500, fee_percent: 15, place: "Leeds", needed_by: day(35) },
      { parent_id: "account-1" },
    ),

    record("donation-1", "donations", "Sam Holloway", "received", {
      kind: "one_off",
      amount: 200,
      received_on: day(-5),
      gift_aid: "yes",
    }),
    record("donation-2", "donations", "Northfield Developments Ltd", "received", {
      kind: "corporate",
      amount: 1500,
      received_on: day(-30),
      fund: "Winter meals",
    }),
    ...sampleDonations(today),
    record("grant-1", "grants", "Larkspur Foundation: youth club", "planning", {
      kind: "trust",
      amount_asked: 12000,
      deadline: day(16),
    }),
    record("volunteer-1", "volunteers", "Casey Helper", "applied", {
      kind: "regular",
      role: "Youth club helper",
      hours: 8,
      dbs_needed: "yes",
    }),
    record("programme-1", "programmes", "Winter meals", "running", {
      kind: "service",
      start_date: day(-40),
      budget: 6000,
      spent: 2450,
      people_helped: 85,
    }),

    record(
      "job-1",
      "jobs",
      "Fit shelving in the stockroom",
      "booked",
      { kind: "one_off", price: 420, due: day(4), assigned_to: "Grace", address: "1 Station Street" },
      homeowner,
    ),
    record(
      "job-2",
      "jobs",
      "Monthly window cleaning",
      "in_progress",
      { kind: "repeat", price: 85, due: day(9), assigned_to: "Alan", frequency: "monthly" },
      client,
    ),
    record(
      "lead-1",
      "leads",
      "Morgan Enquirer",
      "new",
      { kind: "website", need: "Asked for a price and an early start.", value: 2400, follow_up: day(1) },
      homeowner,
    ),
    record("stock-1", "stock", "Shelf brackets", "active", {
      kind: "material",
      quantity: 6,
      reorder_level: 20,
      unit_cost: 2.4,
      supplier: "Kestrel Supplies",
    }),

    record(
      "engagement-1",
      "engagements",
      "Pricing review",
      "active",
      { kind: "project", fee: 7200, hours_budget: 60, hours_used: 51, end_date: day(18), lead: "Ada" },
      client,
    ),

    record("course-1", "courses", "First aid at work", "open", {
      kind: "classroom",
      start_date: day(21),
      places: 12,
      places_booked: 9,
      price: 95,
      room: "Room 2",
      tutor: "Grace",
      under_18: "no",
    }),
    record(
      "booking-1",
      "course_bookings",
      "Northfield Developments Ltd",
      "booked",
      { kind: "group", places: 4, booked_on: day(-3), amount: 380 },
      { ...client, parent_id: "course-1" },
    ),

    record("cover-1", "cover_requests", "Saturday morning clinic", "open", {
      kind: "clinic",
      date: day(2),
      starts: "09:00",
      ends: "13:00",
      role: "Registered nurse",
      registered: "yes",
    }),
    record("equipment-1", "equipment", "Fire extinguishers", "in_use", {
      kind: "fire",
      place: "Reception",
      last_checked: day(-350),
      every_months: 12,
    }),
    record(
      "contract-1",
      "service_contracts",
      "Community visits",
      "active",
      { kind: "council", monthly_value: 5200, start_date: day(-300), end_date: day(65) },
      client,
    ),

    record(
      "matter-1",
      "matters",
      "Sale of 21 Orchard Close",
      "opening",
      {
        kind: "conveyancing",
        opened: day(-4),
        fee_earner: "Ada",
        fee_type: "fixed",
        fixed_fee: 950,
        property: "21 Orchard Close",
        conflict_checked: "yes",
        identity_checked: "no",
      },
      homeowner,
    ),
    record(
      "date-1",
      "key_dates",
      "Exchange of contracts",
      "upcoming",
      { kind: "completion", date: day(20), responsible: "Ada" },
      { parent_id: "matter-1" },
    ),
  ];

  const extension = findTemplate("extension");
  const lines: InvoiceLine[] = [
    { description: "Extension: labour", quantity: 24, unit_price: 1050, vat_rate: 20, is_labour: true },
    { description: "Extension: materials", quantity: 24, unit_price: 970, vat_rate: 20, is_labour: false },
  ];
  const proposals: Proposal[] = [
    {
      id: "demo-proposal-1",
      customer_id: "demo-homeowner",
      record_id: "demo-project-2",
      template: extension.id,
      title: "Extension: 5 Church Lane",
      valid_until: day(-5),
      introduction: extension.introduction,
      scope: extension.scope,
      exclusions: extension.exclusions,
      terms: DEFAULT_TERMS,
      vat_treatment: "standard",
      lines,
      ...calculateProposal({ lines, vat_treatment: "standard" }),
      number: "PRO-0001",
      status: "accepted",
      invoiced_percent: 0,
      seller,
      buyer: { ...customers[1] },
      public_token: null,
      sent_at: `${day(-34)}T10:00:00.000Z`,
      last_sent_at: null,
      responded_at: `${day(-30)}T10:00:00.000Z`,
      responded_by: "Sam Holloway",
    },
  ];
  return { customers, industry_records, proposals };
}
