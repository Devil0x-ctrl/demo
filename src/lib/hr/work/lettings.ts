import { CalendarCheck, House, KeyRound, Wrench } from "lucide-react";

import { addDays, formatDate, formatMoney } from "../format";
import type { WorkValues } from "../types";
import { dateCheck, is, num, options, repeatCheck, roundPounds, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const isRental = is("listing", "rent");
const isHome = (values: WorkValues) => text(values.kind) !== "commercial";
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

export const LETTINGS_MODULES: WorkModule[] = [
  {
    id: "properties",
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
      { name: "bedrooms", label: "Bedrooms", type: "number", when: is("kind", "flat", "house", "bungalow", "hmo") },
      {
        name: "furnished",
        label: "Furnishing",
        type: "select",
        when: isRentalHome,
        options: options(["furnished", "Furnished"], ["part", "Part furnished"], ["unfurnished", "Unfurnished"]),
      },
      { name: "available_from", label: "Available from", type: "date" },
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
      if (text(values.epc_rating) !== "exempt") {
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
      { name: "holding_deposit", label: "Holding deposit (£)", type: "money", when: is("kind", "home") },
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
      const weeklyRent = Math.floor(((num(values.monthly_rent) * 12) / 52) * 100) / 100;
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
      { name: "contractor", label: "Contractor" },
      { name: "cost", label: "Cost (£)", type: "money", list: true },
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
      { value: "completed", label: "Fixed", tone: "good", closed: true },
    ],
    checks: (record, today) => [dateCheck("Repair", text(record.data.fix_by), today)],
    total: { label: "Cost of repairs", value: (values) => num(values.cost) },
    steps: [
      "Log the problem and how urgent it is.",
      "Add the contractor and cost.",
      "Mark it fixed when the tenant confirms.",
    ],
  },
];
