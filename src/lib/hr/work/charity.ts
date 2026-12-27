import { CalendarHeart, HandCoins, HandHeart, Landmark } from "lucide-react";

import { PLATFORM_OPTIONS } from "../donations/platforms";
import { formatMoney } from "../format";
import type { WorkValues } from "../types";
import { dateCheck, is, num, options, roundPounds, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const isIndividual = is("kind", "one_off", "regular", "sponsored");

/** 25p for every £1, for donations from people who have made a declaration. */
export const giftAid = (values: WorkValues) =>
  isIndividual(values) && text(values.gift_aid) === "yes" ? roundPounds(num(values.amount) * 0.25) : 0;

const hasGiftAid = (values: WorkValues) => isIndividual(values) && text(values.gift_aid) === "yes";
/** Some platforms claim from HMRC for the charity. Claiming those again would be claiming twice. */
export const isOursToClaim = (values: WorkValues) => hasGiftAid(values) && text(values.gift_aid_by) !== "platform";

export const CHARITY_MODULES: WorkModule[] = [
  {
    id: "donations",
    title: "Donations",
    one: "donation",
    description: "Money given to you, with Gift Aid worked out.",
    icon: HandCoins,
    titleLabel: "Donor",
    kindQuestion: "What kind of donation is it?",
    kinds: options(
      ["one_off", "One-off gift", "From one person"],
      ["regular", "Regular gift", "Monthly or yearly"],
      ["sponsored", "Sponsorship", "Money raised by a supporter"],
      ["corporate", "From a company", "No Gift Aid on these"],
      ["legacy", "Gift in a will", "Left to you by someone"],
    ),
    fields: [
      { name: "amount", label: "Amount (£)", type: "money", required: true, list: true },
      { name: "received_on", label: "Date", type: "date", required: true, list: true },
      {
        name: "frequency",
        label: "How often?",
        type: "select",
        when: is("kind", "regular"),
        required: true,
        options: options(["monthly", "Monthly"], ["yearly", "Yearly"]),
      },
      { name: "gift_aid", label: "Claim Gift Aid?", type: "yesno", required: true, when: isIndividual, list: true },
      {
        name: "declaration_on",
        label: "Gift Aid declaration made on",
        type: "date",
        when: hasGiftAid,
      },
      {
        name: "gift_aid_by",
        label: "Who claims the Gift Aid?",
        type: "select",
        when: hasGiftAid,
        help: "Leave empty if you claim it yourself.",
        options: options(["us", "We do"], ["platform", "The platform does"]),
      },
      { name: "donor_title", label: "Donor's title", placeholder: "Mrs", when: isOursToClaim },
      { name: "house", label: "House name or number", when: isOursToClaim, help: "HMRC asks for this on a claim." },
      { name: "postcode", label: "Postcode", when: isOursToClaim },
      { name: "email", label: "Donor's email" },
      {
        name: "platform",
        label: "Where did it come from?",
        type: "select",
        help: "Leave empty if it was paid straight to you.",
        options: PLATFORM_OPTIONS,
      },
      { name: "campaign", label: "Campaign or page", when: (values) => Boolean(values.platform) },
      { name: "fee", label: "Platform fee (£)", type: "money", when: (values) => Boolean(values.platform) },
      {
        name: "refunded_amount",
        label: "Money given back (£)",
        type: "money",
        when: (values) => num(values.refunded_amount) > 0,
      },
      {
        name: "overclaimed",
        label: "Do you still need to tell HMRC about Gift Aid on the money given back?",
        type: "yesno",
        when: (values) => Boolean(values.overclaimed),
      },
      { name: "fund", label: "For a particular purpose?", placeholder: "Leave empty for general funds" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "pledged", label: "Promised" },
      { value: "received", label: "Received", tone: "good" },
      {
        value: "claimed",
        label: "Gift Aid claimed",
        tone: "good",
        closed: true,
        when: isOursToClaim,
      },
      { value: "refunded", label: "Returned", tone: "bad", closed: true },
    ],
    checks: (record) => {
      if (!isOursToClaim(record.data) || record.status === "pledged") return [];
      const checks: WorkCheck[] = [];
      if (!record.data.declaration_on) {
        checks.push({
          level: "urgent",
          title: "No Gift Aid declaration",
          detail: "You need one from the donor before you claim.",
          source: "https://www.gov.uk/claim-gift-aid/gift-aid-declarations",
        });
      } else {
        checks.push({
          level: "info",
          title: `${formatMoney(giftAid(record.data))} Gift Aid to claim`,
          detail: "Keep the declaration for 6 years after the last donation you claim on.",
          source: "https://www.gov.uk/claim-gift-aid/gift-aid-declarations",
        });
      }
      return checks;
    },
    note: (values) => {
      const extra = giftAid(values);
      return extra > 0
        ? `Gift Aid adds ${formatMoney(extra)}, making it worth ${formatMoney(num(values.amount) + extra)}.`
        : null;
    },
    total: { label: "Donations with Gift Aid", value: (values) => num(values.amount) + giftAid(values) },
    steps: [
      "Link a platform, import its file, or add a gift by hand.",
      "Gift Aid is worked out for you, and each gift is only counted once.",
      "Open Gift Aid claim for the list to send to HMRC.",
    ],
  },
  {
    id: "grants",
    title: "Grants",
    one: "grant",
    description: "Funding you are applying for, and reports you owe funders.",
    icon: Landmark,
    titleLabel: "Funder and project",
    kindQuestion: "Who is the funder?",
    kinds: options(
      ["trust", "Trust or foundation"],
      ["lottery", "National Lottery"],
      ["public", "Council or government"],
      ["company", "Company"],
    ),
    fields: [
      { name: "amount_asked", label: "Amount asked for (£)", type: "money", required: true, list: true },
      { name: "deadline", label: "Application deadline", type: "date", list: true },
      { name: "amount_awarded", label: "Amount awarded (£)", type: "money", list: true },
      { name: "restricted", label: "Can it only be spent on one thing?", type: "yesno" },
      {
        name: "purpose",
        label: "What can it be spent on?",
        type: "textarea",
        when: is("restricted", "yes"),
        required: true,
      },
      { name: "report_due", label: "Next report due", type: "date" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "planning", label: "Writing it" },
      { value: "applied", label: "Applied" },
      { value: "awarded", label: "Awarded", tone: "good" },
      { value: "declined", label: "Not awarded", tone: "bad", closed: true },
      { value: "finished", label: "Finished", closed: true },
    ],
    checks: (record, today) => {
      if (record.status === "planning" && record.data.deadline)
        return [dateCheck("Application", text(record.data.deadline), today)];
      if (record.status === "awarded" && record.data.report_due)
        return [dateCheck("Funder report", text(record.data.report_due), today)];
      return [];
    },
    total: { label: "Awarded", value: (values) => num(values.amount_awarded) },
    steps: [
      "Add the funder and deadline.",
      "Move it to Applied when it is sent.",
      "Once awarded, track the reports you owe.",
    ],
  },
  {
    id: "volunteers",
    title: "Volunteers",
    one: "volunteer",
    description: "People who give their time, and the checks their role needs.",
    icon: HandHeart,
    titleLabel: "Name",
    kindQuestion: "What kind of volunteer?",
    kinds: options(["regular", "Regular volunteer"], ["event", "Event helper"], ["trustee", "Trustee"]),
    fields: [
      { name: "role", label: "Role", required: true, list: true },
      { name: "start_date", label: "Started on", type: "date", list: true },
      { name: "hours", label: "Hours a month", type: "number", list: true, when: is("kind", "regular", "event") },
      { name: "contact", label: "Phone or email" },
      { name: "dbs_needed", label: "Does the role need a DBS check?", type: "yesno", required: true },
      { name: "dbs_checked", label: "DBS checked on", type: "date", when: is("dbs_needed", "yes") },
      {
        name: "eligible",
        label: "Checked they are allowed to be a trustee?",
        type: "yesno",
        when: is("kind", "trustee"),
        required: true,
      },
      { name: "notes", label: "Notes", type: "textarea", help: "Do not record health details here." },
    ],
    statuses: [
      { value: "applied", label: "Applied" },
      { value: "active", label: "Active", tone: "good" },
      { value: "paused", label: "Taking a break" },
      { value: "left", label: "Left", closed: true },
    ],
    checks: (record) => {
      const checks: WorkCheck[] = [];
      const level = record.status === "active" ? "urgent" : "soon";
      if (text(record.data.dbs_needed) === "yes" && !record.data.dbs_checked) {
        checks.push({
          level,
          title: "DBS check not recorded",
          detail: "Finish it before they start the role.",
          source: "https://www.gov.uk/find-out-dbs-check",
        });
      }
      if (text(record.data.kind) === "trustee" && text(record.data.eligible) !== "yes") {
        checks.push({
          level,
          title: "Trustee eligibility not checked",
          detail: "Some people are not allowed to be trustees.",
          source:
            "https://www.gov.uk/guidance/automatic-disqualification-rules-for-charity-trustees-and-charity-senior-positions",
        });
      }
      return checks;
    },
    steps: [
      "Add the person and their role.",
      "Say whether it needs a DBS check.",
      "Move them to Active when the checks are done.",
    ],
  },
  {
    id: "programmes",
    title: "Projects & events",
    one: "project or event",
    description: "What you run, what it costs and how many people it helps.",
    icon: CalendarHeart,
    titleLabel: "Name",
    kindQuestion: "What are you planning?",
    kinds: options(["service", "Ongoing service"], ["event", "Event"], ["campaign", "Fundraising campaign"]),
    fields: [
      { name: "start_date", label: "Start date", type: "date", required: true, list: true },
      { name: "venue", label: "Venue", when: is("kind", "event") },
      { name: "budget", label: "Budget (£)", type: "money", list: true },
      { name: "spent", label: "Spent so far (£)", type: "money" },
      { name: "target", label: "Fundraising target (£)", type: "money", when: is("kind", "campaign", "event") },
      {
        name: "people_helped",
        label: "People helped",
        type: "number",
        list: true,
        when: is("kind", "service", "event"),
      },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "planning", label: "Planning" },
      { value: "running", label: "Running", tone: "good" },
      { value: "finished", label: "Finished", closed: true },
    ],
    checks: (record) =>
      num(record.data.budget) > 0 && num(record.data.spent) > num(record.data.budget)
        ? [
            {
              level: "urgent",
              title: "Over budget",
              detail: `By ${formatMoney(num(record.data.spent) - num(record.data.budget))}.`,
            },
          ]
        : [],
    total: { label: "Budgets", value: (values) => num(values.budget) },
    steps: [
      "Add the project or event.",
      "Set a budget and update what is spent.",
      "Record who it helped for your reports.",
    ],
  },
];
