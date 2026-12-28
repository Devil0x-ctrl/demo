import {
  CalendarCheck,
  ClipboardCheck,
  Handshake,
  House,
  KeyRound,
  KeySquare,
  Landmark,
  Mailbox,
  PhoneIncoming,
  Repeat,
  UserSearch,
  UsersRound,
  Wrench,
} from "lucide-react";

import { addDays, formatDate, formatMoney } from "../format";
import type { WorkValues } from "../types";
import { addMonths, dateCheck, is, num, options, repeatCheck, roundPounds, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const isRental = is("listing", "rent");
const isHome = (values: WorkValues) => !["commercial", "block"].includes(text(values.kind));
const isManaged = (values: WorkValues) => isRental(values) && text(values.service) !== "tenant_find";
const isRentalHome = (values: WorkValues) => isRental(values) && isHome(values);

const FEES = "https://www.gov.uk/guidance/fees-you-can-charge-as-part-of-a-tenancy";

/** The most that can be taken as a deposit in England: 5 weeks' rent, or 6 weeks from £50,000 a year. */
export function maximumDeposit(monthlyRent: number): number | null {
  const yearly = monthlyRent * 12;
  if (yearly <= 0 || yearly > 100_000) return null;
  return Math.floor(((yearly * (yearly < 50_000 ? 5 : 6)) / 52) * 100) / 100;
}

export const managementFee = (values: WorkValues) =>
  roundPounds((num(values.monthly_rent) * num(values.fee_percent)) / 100);

const RENT_RULES =
  "https://www.gov.uk/government/publications/guide-to-the-renters-rights-act/guide-to-the-renters-rights-act";

export const LETTINGS_GROUPS = { find: "Find tenants", homes: "Homes & tenancies", care: "Repairs & safety" };

/** The most that can be taken as a holding deposit in England: one week's rent. */
export const maximumHolding = (monthlyRent: number) => Math.floor(((monthlyRent * 12) / 52) * 100) / 100;

/** The soonest a new rent can start: two months after the notice, and a year after the last rent was set. */
export function earliestIncrease(givenOn: string, rentSetOn: string): string {
  const notice = addMonths(givenOn, 2);
  const year = rentSetOn ? addDays(rentSetOn, 364) : notice;
  return notice > year ? notice : year;
}

/** How often each planned job is usually done, in months. */
export const USUAL_MONTHS: Record<string, number> = {
  gas: 12,
  eicr: 60,
  epc: 120,
  alarms: 12,
  legionella: 24,
  pat: 12,
  fire_risk: 12,
  boiler_service: 12,
  gutters: 12,
};

export const nextPlanned = (values: WorkValues): string | null => {
  const months = num(values.every_months);
  return values.last_done && months > 0 ? addMonths(text(values.last_done), months) : null;
};

/** The rent many referencing companies accept: the yearly income divided by 30. */
export const affordableRent = (income: number) => Math.floor(income / 30);

/** Days a repair should take, unless you choose another date. */
export const REPAIR_DAYS: Record<string, number> = { emergency: 1, urgent: 7, routine: 28 };

export const needsLandlord = (values: WorkValues, limit: number) =>
  limit > 0 &&
  num(values.quote) > limit &&
  // A price that went up after they agreed has to be agreed again.
  (!values.landlord_approved || (Boolean(values.approved_quote) && num(values.approved_quote) < num(values.quote)));

export const LETTINGS_MODULES: WorkModule[] = [
  {
    id: "properties",
    group: LETTINGS_GROUPS.homes,
    title: "Properties",
    one: "property",
    description: "Homes and units you let, manage or sell. Safety dates are tracked for you.",
    icon: House,
    titleLabel: "Address",
    kindQuestion: "What kind of property is it?",
    kinds: options(
      ["flat", "Flat", "Apartment or maisonette"],
      ["house", "House", "Terraced, semi or detached"],
      ["bungalow", "Bungalow", "Single storey home"],
      ["studio", "Studio", "One main room"],
      ["room", "Room", "A room in a shared house"],
      ["hmo", "Whole shared house", "Let to several households"],
      ["block", "Block of flats", "A whole building you look after"],
      ["commercial", "Shop or office", "Commercial unit"],
    ),
    customerLabel: "Landlord or owner",
    fields: [
      {
        name: "listing",
        label: "What are you doing with it?",
        type: "select",
        required: true,
        list: true,
        options: options(["rent", "Letting it"], ["sale", "Selling it"]),
      },
      {
        name: "service",
        label: "Service for the landlord",
        type: "select",
        required: true,
        when: isRental,
        options: options(
          ["full_management", "Full management"],
          ["rent_collection", "Rent collection"],
          ["tenant_find", "Tenant find only"],
        ),
      },
      { name: "monthly_rent", label: "Monthly rent (£)", type: "money", required: true, when: isRental, list: true },
      { name: "asking_price", label: "Asking price (£)", type: "money", required: true, when: is("listing", "sale") },
      {
        name: "fee_percent",
        label: "Your fee (% of rent)",
        type: "number",
        max: 100,
        when: (values) => isRental(values) && text(values.service) !== "tenant_find",
      },
      {
        name: "spend_limit",
        label: "Repairs you can approve without asking (£)",
        type: "money",
        when: isManaged,
        help: "Quotes above this wait for the landlord to say yes.",
      },
      {
        name: "reserve",
        label: "Keep back for bills (£)",
        type: "money",
        when: isManaged,
        help: "This much always stays in your client account.",
      },
      {
        name: "landlord_abroad",
        label: "Does the landlord live outside the UK?",
        type: "yesno",
        when: isManaged,
        help: "You may have to hold back tax from their rent.",
      },
      {
        name: "tax_letter",
        label: "Has HMRC written to say you can pay them without holding back tax?",
        type: "yesno",
        when: (values) => isManaged(values) && text(values.landlord_abroad) === "yes",
      },
      {
        name: "tax_percent",
        label: "Tax to hold back (%)",
        type: "number",
        max: 100,
        when: (values) =>
          isManaged(values) && text(values.landlord_abroad) === "yes" && text(values.tax_letter) !== "yes",
        help: "Check the current basic rate with HMRC or your accountant.",
      },
      { name: "area", label: "Town or area", help: "Used to match people looking there." },
      { name: "bedrooms", label: "Bedrooms", type: "number", when: is("kind", "flat", "house", "bungalow", "hmo") },
      {
        name: "furnished",
        label: "Furnishing",
        type: "select",
        when: isRentalHome,
        options: options(["furnished", "Furnished"], ["part", "Part furnished"], ["unfurnished", "Unfurnished"]),
      },
      { name: "available_from", label: "Available from", type: "date" },
      { name: "pets_ok", label: "Are pets welcome?", type: "yesno", when: isRentalHome },
      {
        name: "council_tax",
        label: "Council tax band",
        type: "select",
        when: isHome,
        options: options(
          ["a", "A"],
          ["b", "B"],
          ["c", "C"],
          ["d", "D"],
          ["e", "E"],
          ["f", "F"],
          ["g", "G"],
          ["h", "H"],
        ),
      },
      {
        name: "best_bits",
        label: "Best things about it",
        type: "textarea",
        shareWithAi: true,
        placeholder: "One on each line, such as: New kitchen",
        help: "Used to write the advert.",
      },
      {
        name: "epc_rating",
        label: "Energy rating (EPC)",
        type: "select",
        options: options(
          ["a", "A"],
          ["b", "B"],
          ["c", "C"],
          ["d", "D"],
          ["e", "E"],
          ["f", "F"],
          ["g", "G"],
          ["exempt", "Exempt"],
        ),
      },
      {
        name: "epc_date",
        label: "Date of the energy certificate",
        type: "date",
        when: (values) => Boolean(values.epc_rating) && text(values.epc_rating) !== "exempt",
      },
      { name: "has_gas", label: "Is there gas?", type: "yesno", required: true, when: isRentalHome },
      {
        name: "gas_checked",
        label: "Last gas safety check",
        type: "date",
        when: (values) => isRentalHome(values) && text(values.has_gas) === "yes",
      },
      { name: "electrical_checked", label: "Last electrical safety check", type: "date", when: isRentalHome },
      {
        name: "licence_expires",
        label: "HMO licence expires",
        type: "date",
        when: is("kind", "hmo", "room"),
        help: "Ask the council whether this shared house needs a licence.",
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "preparing", label: "Getting ready" },
      { value: "available", label: "On the market" },
      { value: "under_offer", label: "Offer agreed" },
      { value: "let", label: "Let", tone: "good", when: isRental },
      { value: "sold", label: "Sold", tone: "good", closed: true, when: is("listing", "sale") },
      { value: "off_market", label: "Off the market", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      if (!record.customer_id) {
        checks.push({
          level: "soon",
          title: "No landlord or owner linked",
          detail: "Link one so proposals and invoices fill themselves in.",
        });
      }
      if (isRentalHome(values)) {
        if (text(values.has_gas) === "yes") {
          checks.push(
            repeatCheck("Gas safety check", values.gas_checked, 12, today, "https://www.hse.gov.uk/gas/landlords/"),
          );
        }
        checks.push(
          repeatCheck(
            "Electrical safety check",
            values.electrical_checked,
            60,
            today,
            "https://www.gov.uk/government/publications/electrical-safety-standards-in-the-private-and-social-rented-sectors-guidance",
          ),
        );
        if (["f", "g"].includes(text(values.epc_rating))) {
          checks.push({
            level: "urgent",
            title: "Energy rating is too low to let",
            detail: "Rented homes need an E or better, unless an exemption is registered.",
            source:
              "https://www.gov.uk/guidance/domestic-private-rented-property-minimum-energy-efficiency-standard-landlord-guidance",
          });
        }
      }
      if (text(values.epc_rating) !== "exempt" && text(values.kind) !== "block") {
        checks.push(
          repeatCheck(
            "Energy certificate",
            values.epc_date,
            120,
            today,
            "https://www.gov.uk/buy-sell-your-home/energy-performance-certificates",
          ),
        );
      }
      if (values.licence_expires) {
        checks.push(dateCheck("HMO licence renewal", text(values.licence_expires), today));
      } else if (isRental(values) && is("kind", "hmo", "room")(values)) {
        checks.push({
          level: "soon",
          title: "Check if an HMO licence is needed",
          detail: "Shared houses often need one. The rules depend on the council.",
          source: "https://www.gov.uk/house-in-multiple-occupation-licence",
        });
      }
      if (text(values.landlord_abroad) === "yes" && text(values.tax_letter) !== "yes" && !num(values.tax_percent)) {
        checks.push({
          level: "soon",
          title: "Landlord lives abroad",
          detail: "Enter the tax rate to hold back, or say that HMRC has written to you.",
          source: "https://www.gov.uk/tax-uk-income-live-abroad/rent",
        });
      }
      return checks;
    },
    note: (values) => {
      const fee = managementFee(values);
      return isRental(values) && fee > 0 ? `Your fee works out at ${formatMoney(fee)} a month before VAT.` : null;
    },
    charge: (record) => {
      const fee = managementFee(record.data);
      return fee > 0 ? { description: `Management fee for one month: ${record.title}`, amount: fee } : null;
    },
    total: { label: "Monthly rent roll", value: (values) => (isRental(values) ? num(values.monthly_rent) : 0) },
    steps: [
      "Add a property and say whether you are letting or selling it.",
      "Fill in the safety dates. You are reminded 30 days before each one runs out.",
      "Send the landlord a management proposal, then add the tenancy.",
    ],
  },
  {
    id: "tenancies",
    group: LETTINGS_GROUPS.homes,
    title: "Tenancies",
    one: "tenancy",
    description: "Who lives where, their rent, and whether the deposit is protected.",
    icon: KeyRound,
    titleLabel: "Tenant names",
    kindQuestion: "What kind of tenancy is it?",
    kinds: options(
      ["home", "Private tenant", "Someone renting a home to live in"],
      ["company", "Company let", "A business renting a home"],
      ["commercial", "Commercial lease", "Shop, office or unit"],
    ),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "monthly_rent", label: "Monthly rent (£)", type: "money", required: true, list: true },
      { name: "start_date", label: "Start date", type: "date", required: true, list: true },
      { name: "email", label: "Tenant's email" },
      { name: "phone", label: "Tenant's phone" },
      {
        name: "rent_from",
        label: "Track rent from",
        type: "date",
        help: "The first rent day you want the app to count. Leave blank if you do not collect the rent.",
      },
      { name: "end_date", label: "Moved out on", type: "date" },
      { name: "guarantor", label: "Guarantor" },
      { name: "holding_deposit", label: "Holding deposit (£)", type: "money", when: is("kind", "home") },
      { name: "references_passed", label: "References passed on", type: "date" },
      { name: "terms_given", label: "Written terms agreed on", type: "date" },
      { name: "money_received", label: "First rent and deposit received on", type: "date" },
      { name: "papers_given", label: "Safety papers given on", type: "date", when: is("kind", "home") },
      { name: "keys_given", label: "Keys handed over on", type: "date" },
      { name: "deposit", label: "Deposit (£)", type: "money" },
      {
        name: "deposit_received",
        label: "Deposit received on",
        type: "date",
        when: (values) => num(values.deposit) > 0,
      },
      {
        name: "deposit_scheme",
        label: "Protected with",
        type: "select",
        when: (values) => num(values.deposit) > 0 && is("kind", "home")(values),
        options: options(
          ["dps", "Deposit Protection Service"],
          ["mydeposits", "MyDeposits"],
          ["tds", "Tenancy Deposit Scheme"],
        ),
      },
      {
        name: "deposit_protected",
        label: "Protected on",
        type: "date",
        when: (values) => num(values.deposit) > 0 && is("kind", "home")(values),
      },
      { name: "right_to_rent", label: "Right to rent checked on", type: "date", when: is("kind", "home") },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "referencing", label: "Referencing" },
      { value: "signing", label: "Ready to sign" },
      { value: "active", label: "Living there", tone: "good" },
      { value: "notice", label: "Notice given" },
      { value: "ended", label: "Ended", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      if (text(values.kind) !== "home") return [];
      const checks: WorkCheck[] = [];
      const deposit = num(values.deposit);
      const limit = maximumDeposit(num(values.monthly_rent));
      if (limit !== null && deposit > limit) {
        checks.push({
          level: "urgent",
          title: "Deposit is over the legal limit",
          detail: `The most you can take for this rent is ${formatMoney(limit)}.`,
          source: FEES,
        });
      }
      const weeklyRent = maximumHolding(num(values.monthly_rent));
      if (num(values.holding_deposit) > weeklyRent) {
        checks.push({
          level: "urgent",
          title: "Holding deposit is over the legal limit",
          detail: `The most you can take is one week's rent, ${formatMoney(weeklyRent)}.`,
          source: FEES,
        });
      }
      if (deposit > 0 && values.deposit_received) {
        const deadline = addDays(text(values.deposit_received), 30);
        if (!values.deposit_protected)
          checks.push(
            dateCheck(
              "Deposit protection",
              deadline,
              today,
              "https://www.gov.uk/deposit-protection-schemes-and-landlords",
            ),
          );
        else if (text(values.deposit_protected) > deadline) {
          checks.push({
            level: "urgent",
            title: "Deposit was protected late",
            detail: `It should have been protected by ${formatDate(deadline)}. Get advice before you act on this tenancy.`,
            source: "https://www.gov.uk/deposit-protection-schemes-and-landlords",
          });
        } else
          checks.push({
            level: "ok",
            title: "Deposit protected",
            detail: `Done on ${formatDate(text(values.deposit_protected))}.`,
          });
      }
      if (!values.right_to_rent) {
        checks.push({
          level: "urgent",
          title: "Right to rent not checked",
          detail: "Check every adult before the tenancy starts.",
          source: "https://www.gov.uk/check-tenant-right-to-rent-documents",
        });
      } else
        checks.push({
          level: "ok",
          title: "Right to rent checked",
          detail: `Done on ${formatDate(text(values.right_to_rent))}.`,
        });
      if (["referencing", "signing"].includes(record.status) && !values.terms_given) {
        checks.push({
          level: "soon",
          title: "Written terms not agreed yet",
          detail: "Give the tenant the written terms before they agree to the tenancy.",
          source: RENT_RULES,
        });
      }
      checks.push({
        level: "info",
        title: "Tenancies now roll on",
        detail: "Most private tenancies in England can no longer have a fixed end date.",
        source:
          "https://www.gov.uk/government/publications/guide-to-the-renters-rights-act/guide-to-the-renters-rights-act",
      });
      return checks;
    },
    note: (values) => {
      const limit = text(values.kind) === "home" ? maximumDeposit(num(values.monthly_rent)) : null;
      return limit === null
        ? null
        : `In England, the most you can take as a deposit for this rent is ${formatMoney(limit)}.`;
    },
    total: { label: "Rent each month", value: (values) => num(values.monthly_rent) },
    steps: [
      "Choose the property and enter the rent. The legal deposit limit is worked out for you.",
      "Record the right to rent check before the tenant moves in.",
      "Protect the deposit within 30 days. The page counts down for you.",
    ],
  },
  {
    id: "viewings",
    group: LETTINGS_GROUPS.find,
    title: "Viewings",
    one: "viewing",
    description: "Who is looking at which property, and what they thought.",
    icon: CalendarCheck,
    titleLabel: "Applicant or buyer",
    kindQuestion: "What kind of viewing is it?",
    kinds: options(
      ["accompanied", "With one of us", "A colleague shows them round"],
      ["virtual", "Video viewing", "Online or recorded"],
      ["open", "Open viewing", "Several people at once"],
    ),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "time", label: "Time", type: "time", required: true, list: true },
      { name: "phone", label: "Phone" },
      { name: "shown_by", label: "Shown by", when: is("kind", "accompanied", "open") },
      { name: "feedback", label: "Feedback", type: "textarea" },
    ],
    statuses: [
      { value: "booked", label: "Booked" },
      { value: "attended", label: "Attended" },
      { value: "offer", label: "Made an offer", tone: "good", closed: true },
      { value: "not_interested", label: "Not interested", closed: true },
      { value: "no_show", label: "Did not come", tone: "bad", closed: true },
    ],
    checks: (record, today) =>
      record.status === "booked" && text(record.data.date) < today
        ? [
            {
              level: "soon",
              title: "Record how it went",
              detail: `The viewing was on ${formatDate(text(record.data.date))}.`,
            },
          ]
        : [],
    steps: [
      "Pick the property and time.",
      "After the viewing, add feedback.",
      "Mark it as an offer when they want it.",
    ],
  },
  {
    id: "repairs",
    group: LETTINGS_GROUPS.care,
    title: "Repairs",
    one: "repair",
    description: "Problems tenants report, who is fixing them and what it costs.",
    icon: Wrench,
    titleLabel: "What is wrong?",
    kindQuestion: "What needs fixing?",
    kinds: options(
      ["heating", "Heating or hot water"],
      ["plumbing", "Leak or plumbing"],
      ["electrical", "Electrics"],
      ["damp", "Damp or mould"],
      ["appliance", "Appliance"],
      ["security", "Doors, windows or locks"],
      ["other", "Something else"],
    ),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      {
        name: "priority",
        label: "How urgent is it?",
        type: "select",
        required: true,
        list: true,
        options: options(["emergency", "Emergency"], ["urgent", "Urgent"], ["routine", "Routine"]),
      },
      { name: "reported_on", label: "Reported on", type: "date", required: true },
      { name: "fix_by", label: "Fix by", type: "date", required: true, list: true },
      { name: "trade", label: "Tradesperson", type: "record", from: "trades", help: "Add them under Tradespeople." },
      { name: "contractor", label: "Or someone not on your list" },
      {
        name: "job_details",
        label: "What the tradesperson needs to know",
        type: "textarea",
        help: "They see this on their job page.",
      },
      { name: "reported_by", label: "Reported by" },
      { name: "phone", label: "Phone number for access" },
      { name: "access", label: "How to get in", help: "Do not write alarm or key safe codes here." },
      { name: "quote", label: "Quote (£)", type: "money" },
      { name: "landlord_approved", label: "Landlord agreed the cost on", type: "date" },
      {
        name: "approved_quote",
        label: "Cost the landlord agreed (£)",
        type: "money",
        when: (values) => Boolean(values.landlord_approved),
      },
      { name: "visit_on", label: "Visit booked for", type: "date" },
      { name: "cost", label: "Final cost (£)", type: "money", list: true },
      {
        name: "paid_by",
        label: "Who pays?",
        type: "select",
        options: options(
          ["rent", "Landlord, from the rent"],
          ["landlord", "Landlord, straight to the tradesperson"],
          ["tenant", "Tenant"],
          ["agency", "Us"],
        ),
      },
      {
        name: "gas_registered",
        label: "Gas Safe number of the engineer",
        when: is("kind", "heating"),
        help: "Gas work must be done by a Gas Safe registered engineer.",
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "reported", label: "Reported" },
      { value: "quoted", label: "Waiting for approval" },
      { value: "booked", label: "Contractor booked" },
      { value: "done", label: "Work done, to be checked" },
      { value: "completed", label: "Fixed", tone: "good", closed: true },
    ],
    checks: (record, today, parent, context) => {
      const values = record.data;
      const checks: WorkCheck[] = [dateCheck("Repair", text(values.fix_by), today)];
      const limit = num(parent?.data.spend_limit);
      if (needsLandlord(record.data, limit)) {
        checks.push({
          level: "soon",
          title: "Landlord needs to agree the cost",
          detail: `The quote is ${formatMoney(num(values.quote))}. You can approve up to ${formatMoney(limit)}.`,
        });
      }
      if (num(values.cost) > 0 && !values.paid_by) {
        checks.push({ level: "soon", title: "Choose who pays", detail: "Bills from the rent are held back for you." });
      }
      const trade = context?.records.find((row) => row.id === values.trade);
      if (trade && text(trade.data.insurance_expires) < today) {
        checks.push({
          level: "urgent",
          title: "Tradesperson has no current insurance",
          detail: `Ask ${trade.title} for their new certificate before they start.`,
        });
      }
      if (text(values.kind) === "heating" && trade && !trade.data.gas_number && !values.gas_registered) {
        checks.push({
          level: "soon",
          title: "Check for a Gas Safe number",
          detail: "Gas work must be done by a Gas Safe registered engineer.",
          source: "https://www.gassaferegister.co.uk/",
        });
      }
      return checks;
    },
    total: { label: "Cost of repairs", value: (values) => num(values.cost) || num(values.quote) },
    steps: [
      "Tenants can report problems from their own page, or you can log one.",
      "Choose a tradesperson and send them the job link. They can quote, book and finish it.",
      "Big quotes go to the landlord to agree. Mark it fixed when the tenant confirms.",
    ],
  },
  {
    id: "landlord_leads",
    keepFromAi: true,
    group: LETTINGS_GROUPS.find,
    offHome: true,
    title: "New landlords",
    one: "landlord enquiry",
    description: "Landlords you hope to win, their valuations and when to call back.",
    icon: PhoneIncoming,
    titleLabel: "Landlord's name",
    kindQuestion: "What are they looking for?",
    kinds: options(
      ["full_management", "Full management"],
      ["rent_collection", "Rent collection"],
      ["tenant_find", "Tenant find only"],
      ["not_sure", "Not sure yet"],
    ),
    fields: [
      { name: "address", label: "Property address", required: true, list: true },
      { name: "phone", label: "Phone" },
      { name: "email", label: "Email" },
      {
        name: "source",
        label: "How did they find you?",
        type: "select",
        options: options(
          ["recommended", "Recommended"],
          ["website", "Your website"],
          ["portal", "Property website"],
          ["leaflet", "Leaflet or board"],
          ["called", "You called them"],
          ["other", "Another way"],
        ),
      },
      { name: "valuation_date", label: "Valuation date", type: "date", list: true },
      {
        name: "valuation_time",
        label: "Valuation time",
        type: "time",
        when: (values) => Boolean(values.valuation_date),
      },
      { name: "expected_rent", label: "Rent they hope for (£)", type: "money" },
      { name: "our_rent", label: "Rent you suggested (£)", type: "money" },
      { name: "fee_percent", label: "Fee you offered (%)", type: "number", max: 100 },
      { name: "next_call", label: "Call them next on", type: "date" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "new", label: "New" },
      { value: "booked", label: "Valuation booked" },
      { value: "valued", label: "Waiting for their answer" },
      { value: "won", label: "Won", tone: "good", closed: true },
      { value: "lost", label: "Went elsewhere", tone: "bad", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      if (record.status === "booked" && values.valuation_date && text(values.valuation_date) < today) {
        checks.push({
          level: "soon",
          title: "Record the valuation",
          detail: `It was on ${formatDate(text(values.valuation_date))}. Add the rent you suggested.`,
        });
      }
      if (values.next_call) checks.push(dateCheck("Call to the landlord", text(values.next_call), today));
      else if (record.status !== "booked") {
        checks.push({ level: "soon", title: "No call planned", detail: "Choose when to call them next." });
      }
      return checks;
    },
    total: {
      label: "Fees you could win each month",
      value: (values) =>
        roundPounds(((num(values.our_rent) || num(values.expected_rent)) * num(values.fee_percent)) / 100),
    },
    steps: [
      "Add the landlord and book a valuation.",
      "Record the rent you suggested and when to call again.",
      "When they say yes, choose Won and add their property.",
    ],
  },
  {
    id: "applicants",
    keepFromAi: true,
    group: LETTINGS_GROUPS.find,
    title: "Applicants",
    one: "applicant",
    description: "People looking for a home, matched to the ones you have.",
    icon: UserSearch,
    titleLabel: "Name",
    kindQuestion: "Who is looking?",
    kinds: options(
      ["one", "One person"],
      ["couple", "A couple or family"],
      ["sharers", "Friends sharing"],
      ["company", "A company"],
    ),
    fields: [
      { name: "phone", label: "Phone" },
      { name: "email", label: "Email" },
      { name: "budget", label: "Most they can pay each month (£)", type: "money", required: true, list: true },
      { name: "bedrooms", label: "Bedrooms needed", type: "number", max: 20, list: true },
      { name: "area", label: "Where do they want to live?", help: "Towns or areas, separated by commas." },
      { name: "move_by", label: "Wants to move by", type: "date", list: true },
      {
        name: "income",
        label: "Total income a year (£)",
        type: "money",
        help: "For everyone who will pay the rent. This includes benefits.",
        when: (values) => text(values.kind) !== "company",
      },
      { name: "pets", label: "Do they have pets?", type: "yesno" },
      {
        name: "source",
        label: "Where did they come from?",
        type: "select",
        options: options(
          ["rightmove", "Rightmove"],
          ["zoopla", "Zoopla"],
          ["onthemarket", "OnTheMarket"],
          ["website", "Your website"],
          ["walk_in", "Walked in or called"],
          ["other", "Another way"],
        ),
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "new", label: "New" },
      { value: "ready", label: "Ready to view" },
      { value: "viewing", label: "Viewing homes" },
      { value: "offer", label: "Made an offer" },
      { value: "housed", label: "Moved in", tone: "good", closed: true },
      { value: "stopped", label: "Stopped looking", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      const missing = [
        !values.phone && !values.email && "a phone number or email",
        !values.move_by && "a moving date",
        text(values.kind) !== "company" && !values.income && "their income",
      ].filter(Boolean);
      if (record.status === "new" && missing.length > 0) {
        checks.push({
          level: "soon",
          title: "Ask a few more questions",
          detail: `You still need ${missing.join(", ")}.`,
        });
      }
      if (values.move_by && text(values.move_by) < today) {
        checks.push({
          level: "soon",
          title: "Moving date has passed",
          detail: "Ask if they are still looking.",
        });
      }
      const affordable = affordableRent(num(values.income));
      if (affordable > 0 && affordable < num(values.budget)) {
        checks.push({
          level: "info",
          title: "References may ask for a guarantor",
          detail: `Many referencing companies look for a rent of up to ${formatMoney(affordable)} on this income.`,
        });
      }
      return checks;
    },
    steps: [
      "Add what they need: budget, bedrooms, area and moving date.",
      "Open them to see the homes that fit, best first.",
      "Book a viewing, then record their offer.",
    ],
  },
  {
    id: "offers",
    group: LETTINGS_GROUPS.find,
    offHome: true,
    title: "Offers",
    one: "offer",
    description: "Who wants which home, and what the landlord said.",
    icon: Handshake,
    titleLabel: "Who made the offer?",
    kindQuestion: "What is the offer for?",
    kinds: options(["home", "To rent a home"], ["company", "Company let"], ["commercial", "Shop, office or unit"]),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "applicant", label: "Applicant", type: "record", from: "applicants" },
      { name: "rent", label: "Rent offered each month (£)", type: "money", required: true, list: true },
      { name: "start_date", label: "Wants to move in on", type: "date", required: true, list: true },
      { name: "holding_deposit", label: "Holding deposit (£)", type: "money", when: is("kind", "home") },
      { name: "conditions", label: "Anything they asked for", type: "textarea" },
    ],
    statuses: [
      { value: "made", label: "With the landlord" },
      { value: "agreed", label: "Landlord said yes", tone: "good" },
      { value: "started", label: "Tenancy started", tone: "good", closed: true },
      { value: "declined", label: "Landlord said no", tone: "bad", closed: true },
      { value: "withdrawn", label: "Changed their mind", closed: true },
    ],
    checks: (record, _today, parent) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      const advertised = num(parent?.data.monthly_rent);
      if (text(values.kind) === "home" && advertised > 0 && num(values.rent) > advertised) {
        checks.push({
          level: "urgent",
          title: "Offer is above the advertised rent",
          detail: `In England you cannot accept more than the ${formatMoney(advertised)} you advertised.`,
          source: RENT_RULES,
        });
      }
      const limit = maximumHolding(num(values.rent));
      if (num(values.holding_deposit) > limit) {
        checks.push({
          level: "urgent",
          title: "Holding deposit is over the legal limit",
          detail: `The most you can take is one week's rent, ${formatMoney(limit)}.`,
          source: FEES,
        });
      }
      if (record.status === "agreed") {
        checks.push({ level: "soon", title: "Start the tenancy", detail: "Then follow the move-in list." });
      }
      return checks;
    },
    note: (values) =>
      text(values.kind) === "home" && num(values.rent) > 0
        ? `In England, the most you can take to hold it is ${formatMoney(maximumHolding(num(values.rent)))}.`
        : null,
    steps: [
      "Record the offer and tell the landlord.",
      "When they agree, choose Start the tenancy.",
      "The move-in list then takes you to handing over the keys.",
    ],
  },
  {
    id: "tenancy_notices",
    group: LETTINGS_GROUPS.homes,
    offHome: true,
    title: "Rent rises & notices",
    one: "notice",
    description: "Rent increases, people leaving and pet requests, with the dates worked out.",
    icon: Mailbox,
    titleLabel: "What is it about?",
    kindQuestion: "What kind of notice is it?",
    kinds: options(
      ["rent_increase", "Rent increase", "A section 13 notice, Form 4A"],
      ["tenant_leaving", "Tenant is leaving", "They have given notice"],
      ["landlord_notice", "Landlord wants it back", "A section 8 notice"],
      ["pet_request", "Pet request", "The tenant asked to keep a pet"],
    ),
    parent: { module: "tenancies", label: "Tenancy", required: true },
    fields: [
      { name: "given_on", label: "Date given or received", type: "date", required: true, list: true },
      {
        name: "new_rent",
        label: "New rent each month (£)",
        type: "money",
        required: true,
        when: is("kind", "rent_increase"),
      },
      {
        name: "starts_on",
        label: "New rent starts on",
        type: "date",
        required: true,
        when: is("kind", "rent_increase"),
        help: "Use the first day of a rent month.",
      },
      { name: "form_used", label: "Did you use Form 4A?", type: "yesno", when: is("kind", "rent_increase") },
      { name: "leaving_on", label: "Last day", type: "date", required: true, when: is("kind", "tenant_leaving") },
      {
        name: "ground",
        label: "Legal reason (ground)",
        required: true,
        when: is("kind", "landlord_notice"),
        help: "Such as 1A for selling, or 8 for serious arrears.",
      },
      {
        name: "ends_on",
        label: "Earliest court date on the notice",
        type: "date",
        required: true,
        when: is("kind", "landlord_notice"),
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "draft", label: "Getting ready" },
      { value: "given", label: "Given" },
      { value: "challenged", label: "Being challenged", when: is("kind", "rent_increase", "landlord_notice") },
      { value: "finished", label: "Finished", tone: "good", closed: true },
      { value: "withdrawn", label: "Withdrawn", closed: true },
    ],
    checks: (record, today, parent, context) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      const given = text(values.given_on);
      const isPrivate = text(parent?.data.kind) === "home";
      if (is("kind", "rent_increase")(values) && isPrivate) {
        const last = (context?.records ?? [])
          .filter(
            (row) =>
              row.id !== record.id &&
              row.module === "tenancy_notices" &&
              row.parent_id === record.parent_id &&
              row.data.kind === "rent_increase" &&
              ["given", "finished"].includes(row.status) &&
              text(row.data.starts_on) < text(values.starts_on),
          )
          .map((row) => text(row.data.starts_on))
          .sort()
          .at(-1);
        const earliest = earliestIncrease(given, last ?? text(parent?.data.start_date));
        if (text(values.starts_on) < earliest) {
          checks.push({
            level: "urgent",
            title: "New rent starts too soon",
            detail: `It needs two months' notice and a year between rises. The earliest date is ${formatDate(earliest)}.`,
            source: RENT_RULES,
          });
        } else checks.push(dateCheck("New rent", text(values.starts_on), today));
        if (text(values.form_used) !== "yes") {
          checks.push({
            level: "soon",
            title: "Use Form 4A",
            detail: "A rent increase in England only counts when it is on this form.",
            source: "https://www.gov.uk/guidance/assured-tenancy-forms",
          });
        }
      }
      if (is("kind", "tenant_leaving")(values)) {
        if (isPrivate && text(values.leaving_on) < addMonths(given, 2)) {
          checks.push({
            level: "soon",
            title: "Less than two months' notice",
            detail: "The landlord can agree to this. If they do not, the notice should be two months.",
            source: RENT_RULES,
          });
        }
        checks.push(dateCheck("Moving out", text(values.leaving_on), today));
      }
      if (is("kind", "landlord_notice")(values)) {
        checks.push({
          level: "soon",
          title: "Get legal advice on this notice",
          detail: "Each reason has its own notice period and proof. A mistake can mean starting again.",
          source: "https://www.gov.uk/evicting-tenants",
        });
      }
      if (is("kind", "pet_request")(values)) {
        checks.push({ ...dateCheck("Answer to the pet request", addDays(given, 28), today, RENT_RULES) });
      }
      return checks;
    },
    steps: [
      "Choose the tenancy and the kind of notice.",
      "The page tells you if a date is too soon.",
      "A new rent is used in the rent sums from its start date.",
    ],
  },
  {
    id: "key_log",
    group: LETTINGS_GROUPS.homes,
    offHome: true,
    title: "Keys",
    one: "set of keys",
    description: "Where every set of keys is, and who should bring them back.",
    icon: KeySquare,
    titleLabel: "Key tag number",
    titleHelp: "Never write the address on the tag itself.",
    kindQuestion: "What is it?",
    kinds: options(["keys", "Set of keys"], ["fob", "Fob or card"], ["parking", "Parking permit"]),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "holder", label: "Who has them?", list: true },
      { name: "out_on", label: "Taken on", type: "date" },
      { name: "due_back", label: "Due back on", type: "date", list: true },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "office", label: "In the office", tone: "good" },
      { value: "out", label: "Borrowed" },
      { value: "tenant", label: "With the tenant" },
      { value: "lost", label: "Lost", tone: "bad" },
    ],
    checks: (record, today) => {
      if (record.status === "lost") {
        return [{ level: "urgent", title: "Keys are lost", detail: "Think about changing the locks." }];
      }
      return record.status === "out" && record.data.due_back
        ? [dateCheck("Return of the keys", text(record.data.due_back), today)]
        : [];
    },
    steps: [
      "Give each set a number.",
      "Record who takes them and when they are due back.",
      "Late ones show on your home page.",
    ],
  },
  {
    id: "inspections",
    group: LETTINGS_GROUPS.care,
    offHome: true,
    title: "Inspections",
    one: "inspection",
    description: "Inventories, routine visits and check-outs, with what you found.",
    icon: ClipboardCheck,
    titleLabel: "Name this visit",
    kindQuestion: "What kind of visit is it?",
    kinds: options(
      ["check_in", "Inventory and check-in", "Before the tenant moves in"],
      ["routine", "Routine visit", "While they live there"],
      ["check_out", "Check-out", "When they leave"],
    ),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "tenancy", label: "Tenancy", type: "record", from: "tenancies" },
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "time", label: "Time", type: "time" },
      { name: "done_by", label: "Who is going?" },
      { name: "tenant_told", label: "Tenant told on", type: "date", when: is("kind", "routine", "check_out") },
      {
        name: "condition",
        label: "Condition",
        type: "select",
        list: true,
        options: options(["good", "Good"], ["fair", "Fair, small jobs needed"], ["poor", "Poor, needs work"]),
      },
      { name: "findings", label: "What you found, room by room", type: "textarea" },
      { name: "meters", label: "Meter readings" },
      { name: "next_due", label: "Next visit due", type: "date", when: is("kind", "routine", "check_in") },
    ],
    statuses: [
      { value: "booked", label: "Booked" },
      { value: "done", label: "Done", tone: "good", closed: true },
      { value: "cancelled", label: "Cancelled", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      const date = text(values.date);
      if (date < today) {
        checks.push({ level: "soon", title: "Record what you found", detail: `The visit was on ${formatDate(date)}.` });
      } else checks.push(dateCheck("Visit", date, today));
      if (is("kind", "routine", "check_out")(values)) {
        const told = text(values.tenant_told);
        if (!told || told >= date) {
          checks.push({
            level: "soon",
            title: told ? "Too little notice" : "Tell the tenant",
            detail: "Give at least 24 hours' notice in writing.",
            source: "https://www.gov.uk/private-renting/your-rights-and-responsibilities",
          });
        }
      }
      return checks;
    },
    steps: [
      "Book the visit and tell the tenant.",
      "Write down what you find, room by room.",
      "Turn any problem into a repair.",
    ],
  },
  {
    id: "planned_work",
    group: LETTINGS_GROUPS.care,
    offHome: true,
    title: "Planned work",
    one: "planned job",
    description: "Safety checks and upkeep that repeat, so nothing is forgotten.",
    icon: Repeat,
    titleLabel: "Name this job",
    kindQuestion: "What kind of job is it?",
    kinds: options(
      ["gas", "Gas safety check"],
      ["eicr", "Electrical safety check"],
      ["epc", "Energy certificate"],
      ["alarms", "Smoke and carbon monoxide alarms"],
      ["fire_risk", "Fire risk assessment"],
      ["legionella", "Legionella risk check"],
      ["pat", "Appliance (PAT) test"],
      ["boiler_service", "Boiler service"],
      ["gutters", "Gutters and roof"],
      ["other", "Something else"],
    ),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "every_months", label: "Repeat every (months)", type: "number", min: 1, max: 240, required: true },
      { name: "last_done", label: "Last done on", type: "date", list: true },
      { name: "trade", label: "Tradesperson", type: "record", from: "trades" },
      { name: "cost", label: "Usual cost (£)", type: "money", list: true },
      { name: "certificate", label: "Certificate number" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "active", label: "Running", tone: "good" },
      { value: "paused", label: "Paused", closed: true },
    ],
    checks: (record, today) => {
      const name = record.title;
      const due = nextPlanned(record.data);
      return due
        ? [dateCheck(name, due, today)]
        : [{ level: "soon", title: `${name}: no date recorded`, detail: "Add when it was last done." }];
    },
    note: (values) => {
      const usual = USUAL_MONTHS[text(values.kind)];
      const due = nextPlanned(values);
      if (due) return `Next due on ${formatDate(due)}.`;
      return usual ? `This is usually done every ${usual} months.` : null;
    },
    total: {
      label: "Planned cost each year",
      value: (values) =>
        num(values.every_months) > 0 ? roundPounds((num(values.cost) * 12) / num(values.every_months)) : 0,
    },
    steps: [
      "Add each job that repeats, and when it was last done.",
      "You are reminded 30 days before it is due.",
      "Choose Book it to make a job for the tradesperson, or Done today to reset the date.",
    ],
  },
  {
    id: "trades",
    group: LETTINGS_GROUPS.care,
    offHome: true,
    title: "Tradespeople",
    one: "tradesperson",
    description: "Who you use, with their insurance and registrations checked.",
    icon: UsersRound,
    titleLabel: "Name or business",
    kindQuestion: "What do they do?",
    kinds: options(
      ["heating", "Heating and gas"],
      ["plumbing", "Plumbing"],
      ["electrical", "Electrics"],
      ["building", "Building"],
      ["handyman", "Handyman"],
      ["roofing", "Roofing"],
      ["locksmith", "Locks"],
      ["cleaning", "Cleaning"],
      ["garden", "Gardening"],
      ["inspector", "Inspections and certificates"],
      ["other", "Something else"],
    ),
    fields: [
      { name: "phone", label: "Phone", list: true },
      { name: "email", label: "Email" },
      { name: "insurance_expires", label: "Insurance runs out on", type: "date", list: true },
      { name: "gas_number", label: "Gas Safe number", when: is("kind", "heating") },
      { name: "gas_expires", label: "Gas Safe card runs out on", type: "date", when: is("kind", "heating") },
      { name: "scheme", label: "Electrical scheme and number", when: is("kind", "electrical", "inspector") },
      { name: "out_of_hours", label: "Do they come out at night and weekends?", type: "yesno" },
      { name: "call_out", label: "Call-out charge (£)", type: "money" },
      { name: "hourly_rate", label: "Hourly rate (£)", type: "money" },
      { name: "areas", label: "Areas they cover" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "checking", label: "Being checked" },
      { value: "approved", label: "Approved", tone: "good" },
      { value: "stopped", label: "No longer used", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [
        values.insurance_expires
          ? dateCheck("Insurance", text(values.insurance_expires), today)
          : { level: "urgent", title: "Insurance not recorded", detail: "Ask for a copy before you send them a job." },
      ];
      if (is("kind", "heating")(values)) {
        checks.push(
          values.gas_number
            ? values.gas_expires
              ? dateCheck("Gas Safe card", text(values.gas_expires), today)
              : { level: "soon", title: "Gas Safe card date missing", detail: "It is printed on the card." }
            : {
                level: "urgent",
                title: "Gas Safe number not recorded",
                detail: "Check them on the register before any gas work.",
                source: "https://www.gassaferegister.co.uk/",
              },
        );
      }
      return checks;
    },
    steps: [
      "Add the people you trust.",
      "Record their insurance and registrations.",
      "Choose them on a repair and send the job link.",
    ],
  },
  {
    id: "client_money",
    keepFromAi: true,
    hidden: true,
    offHome: true,
    title: "Client money records",
    one: "client money record",
    description: "Every payment in and out of your client account.",
    icon: Landmark,
    titleLabel: "Who or what for?",
    kindQuestion: "What happened?",
    kinds: options(
      ["rent_in", "Rent came in"],
      ["landlord_in", "Money from the landlord"],
      ["deposit_in", "Deposit came in"],
      ["bill_out", "Bill paid for the landlord"],
      ["fee_out", "Your fee taken"],
      ["tax_out", "Tax held back"],
      ["landlord_out", "Landlord paid"],
      ["refund_out", "Refund to the tenant"],
      ["deposit_out", "Deposit paid out or sent to a scheme"],
    ),
    parent: { module: "properties", label: "Property", required: true },
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "amount", label: "Amount (£)", type: "money", required: true, min: 0.01, list: true },
      {
        name: "tenancy",
        label: "Tenancy",
        type: "record",
        from: "tenancies",
        when: is("kind", "rent_in", "refund_out", "deposit_in", "deposit_out"),
      },
      { name: "fee", label: "Your fee on this rent, with VAT (£)", type: "money", when: is("kind", "rent_in") },
      { name: "fee_vat", label: "VAT in that fee (£)", type: "money", when: is("kind", "rent_in", "fee_out") },
      { name: "repair", label: "Repair", type: "record", from: "repairs", when: is("kind", "bill_out") },
      { name: "tax_base", label: "Amount the tax was worked out on (£)", type: "money", when: is("kind", "tax_out") },
      { name: "reference", label: "Bank reference" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [{ value: "recorded", label: "Recorded", tone: "good", closed: true }],
    steps: [
      "Record money on the Rent & landlords page.",
      "Open a record here to correct it.",
      "Deleting one changes the balances straight away.",
    ],
  },
];
