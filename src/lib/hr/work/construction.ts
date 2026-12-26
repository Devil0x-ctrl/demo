import { ClipboardList, FilePlus2, HardHat, ShieldCheck } from "lucide-react";

import { formatDate } from "../format";
import type { WorkValues } from "../types";
import { dateCheck, is, num, options, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const CDM = "https://www.hse.gov.uk/construction/cdm/faq/index.htm";
const VAT = "https://www.gov.uk/vat-builders";
const NEEDS_PLANNING = is("kind", "new_build", "extension", "loft", "conversion");

/** HSE must be told about longer or larger jobs. "maybe" means it depends on how many people work each day. */
export function needsF10(values: WorkValues): "yes" | "maybe" | "no" {
  const days = num(values.working_days);
  const workers = num(values.max_workers);
  if ((days > 30 && workers > 20) || num(values.person_days) > 500) return "yes";
  return !values.person_days && days * workers > 500 ? "maybe" : "no";
}

export const CONSTRUCTION_MODULES: WorkModule[] = [
  {
    id: "projects",
    title: "Building projects",
    one: "project",
    description: "Every job from first enquiry to handover, with the safety steps built in.",
    icon: HardHat,
    titleLabel: "Project name",
    kindQuestion: "What are you building?",
    kinds: options(
      ["new_build", "New build", "New houses, flats or buildings"],
      ["extension", "Extension", "Adding space to a building"],
      ["loft", "Loft conversion", "Turning a loft into rooms"],
      ["conversion", "Conversion", "Changing a building's use"],
      ["refurbishment", "Refurbishment", "Renovation, kitchens, bathrooms"],
      ["fit_out", "Commercial fit-out", "Shops, offices and units"],
      ["groundworks", "Groundworks", "Foundations, drainage, paving"],
      ["roofing", "Roofing", "New roofs and repairs"],
      ["maintenance", "Repairs & maintenance", "Small jobs and contracts"],
    ),
    customerLabel: "Client",
    fields: [
      { name: "site_address", label: "Site address", type: "textarea", required: true },
      { name: "contract_value", label: "Contract value before VAT (£)", type: "money", list: true },
      { name: "plots", label: "Number of homes or units", type: "number", when: is("kind", "new_build", "conversion") },
      {
        name: "floor_area",
        label: "Floor area (m²)",
        type: "number",
        when: is("kind", "new_build", "extension", "loft", "conversion", "fit_out", "roofing"),
      },
      {
        name: "empty_two_years",
        label: "Has the home been empty for 2 years or more?",
        type: "yesno",
        when: is("kind", "refurbishment"),
      },
      {
        name: "planning",
        label: "Planning permission",
        type: "select",
        when: NEEDS_PLANNING,
        options: options(
          ["not_checked", "Not checked yet"],
          ["not_needed", "Not needed"],
          ["applied", "Applied for"],
          ["granted", "Granted"],
        ),
      },
      { name: "start_date", label: "Start on site", type: "date", list: true },
      { name: "end_date", label: "Finish date", type: "date", list: true },
      { name: "working_days", label: "Working days on site", type: "number" },
      { name: "max_workers", label: "Most workers on site at once", type: "number" },
      {
        name: "person_days",
        label: "Total person-days",
        type: "number",
        help: "10 people for 5 days is 50 person-days.",
        when: (values) => num(values.working_days) * num(values.max_workers) > 500,
      },
      { name: "more_contractors", label: "Will more than one contractor work on it?", type: "yesno" },
      {
        name: "principals_appointed",
        label: "Principal designer and principal contractor appointed?",
        type: "yesno",
        when: is("more_contractors", "yes"),
      },
      { name: "f10_sent", label: "HSE told (F10) on", type: "date", when: (values) => needsF10(values) !== "no" },
      { name: "phase_plan", label: "Construction phase plan ready?", type: "yesno" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
    statuses: [
      { value: "enquiry", label: "Enquiry" },
      { value: "quoted", label: "Proposal sent" },
      { value: "won", label: "Won, getting ready" },
      { value: "on_site", label: "On site" },
      { value: "snagging", label: "Snagging" },
      { value: "completed", label: "Handed over", tone: "good", closed: true },
      { value: "lost", label: "Lost", tone: "bad", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const checks: WorkCheck[] = [];
      const kind = text(values.kind);
      const isGoingAhead = ["won", "on_site", "snagging"].includes(record.status);
      const level = record.status === "on_site" ? "urgent" : "soon";
      const f10 = needsF10(values);
      if (f10 === "yes" && !values.f10_sent) {
        checks.push({
          level: isGoingAhead ? "urgent" : "soon",
          title: "HSE must be told about this project",
          detail: "The client sends an F10 before work starts, because of the size of the job.",
          source: CDM,
        });
      } else if (f10 === "maybe") {
        checks.push({
          level: "soon",
          title: "Work out the total person-days",
          detail: "Over 500 means HSE must be told. Edit the project to add the figure.",
          source: CDM,
        });
      } else if (values.f10_sent) {
        checks.push({ level: "ok", title: "HSE told", detail: `F10 sent on ${formatDate(text(values.f10_sent))}.` });
      }
      if (isGoingAhead) {
        if (text(values.phase_plan) === "yes") {
          checks.push({ level: "ok", title: "Construction phase plan ready", detail: "Keep it up to date on site." });
        } else {
          checks.push({
            level,
            title: "Construction phase plan needed",
            detail: "Every project needs one before work starts, even small jobs.",
            source: CDM,
          });
        }
        if (text(values.more_contractors) === "yes" && text(values.principals_appointed) !== "yes") {
          checks.push({
            level,
            title: "Principal roles not appointed",
            detail: "With more than one contractor, the client appoints a principal designer and principal contractor.",
            source: CDM,
          });
        }
        if (NEEDS_PLANNING(values) && !["granted", "not_needed"].includes(text(values.planning))) {
          checks.push({
            level,
            title: "Planning permission not settled",
            detail: "Confirm it is granted or not needed before you build.",
            source: "https://www.gov.uk/planning-permission-england-wales",
          });
        }
        if (values.end_date && record.status !== "snagging") {
          checks.push(dateCheck("Finish date", text(values.end_date), today));
        }
      }
      if (kind === "new_build") {
        checks.push({
          level: "info",
          title: "VAT may be 0%",
          detail: "Building a new house or flat can be zero-rated if conditions are met.",
          source: VAT,
        });
      } else if (kind === "conversion" || (kind === "refurbishment" && text(values.empty_two_years) === "yes")) {
        checks.push({
          level: "info",
          title: "VAT may be 5%",
          detail: "Some conversions and homes empty for 2 years get the reduced rate.",
          source: VAT,
        });
      }
      return checks;
    },
    note: (values) => {
      const answer = needsF10(values);
      if (answer === "yes") return "This job is big enough that HSE must be told before work starts.";
      if (answer === "maybe") return "HSE may need to be told. Add the total person-days to find out.";
      return null;
    },
    charge: (record) => {
      const value = num(record.data.contract_value);
      return value > 0 && value <= 1_000_000 ? { description: record.title, amount: value } : null;
    },
    total: { label: "Contract value", value: (values) => num(values.contract_value) },
    steps: [
      "Choose the type of build. You only see questions that fit it.",
      "Create a proposal from the project and send it to the client.",
      "Move it through the stages. Safety steps appear when they are needed.",
    ],
  },
  {
    id: "variations",
    title: "Variations",
    one: "variation",
    description: "Extra or changed work, so you are paid for everything you do.",
    icon: FilePlus2,
    titleLabel: "What has changed?",
    kindQuestion: "What kind of change is it?",
    kinds: options(
      ["extra", "Extra work", "Something added to the job"],
      ["change", "Changed work", "A different specification"],
      ["omission", "Work removed", "Something taken out"],
    ),
    parent: { module: "projects", label: "Project", required: true },
    fields: [
      { name: "requested_by", label: "Asked for by", required: true },
      { name: "requested_on", label: "Asked on", type: "date", required: true, list: true },
      { name: "value", label: "Price before VAT (£)", type: "money", list: true, when: is("kind", "extra", "change") },
      { name: "saving", label: "Amount to take off (£)", type: "money", when: is("kind", "omission") },
      { name: "extra_days", label: "Extra days needed", type: "number" },
      { name: "started", label: "Has the work started?", type: "yesno" },
      { name: "notes", label: "Details", type: "textarea" },
    ],
    statuses: [
      { value: "requested", label: "Asked for" },
      { value: "priced", label: "Price sent" },
      { value: "agreed", label: "Agreed in writing", tone: "good" },
      { value: "invoiced", label: "Invoiced", tone: "good", closed: true },
      { value: "declined", label: "Declined", tone: "bad", closed: true },
    ],
    checks: (record) =>
      text(record.data.started) === "yes" && ["requested", "priced"].includes(record.status)
        ? [
            {
              level: "urgent",
              title: "Work started without written agreement",
              detail: "Get the price agreed in writing, or it may be hard to charge for.",
            },
          ]
        : [],
    charge: (record) => {
      const value = num(record.data.value);
      return value > 0 ? { description: `Variation: ${record.title}`, amount: value } : null;
    },
    total: { label: "Extra work", value: (values) => num(values.value) - num(values.saving) },
    steps: ["Log the change on the day it is asked for.", "Price it and get a written yes.", "Invoice it from here."],
  },
  {
    id: "site_diary",
    title: "Site diary",
    one: "diary entry",
    description: "A dated record of each day on site. Useful if there is ever a dispute.",
    icon: ClipboardList,
    titleLabel: "What happened?",
    kindQuestion: "What are you recording?",
    kinds: options(
      ["daily", "Daily log", "Work done today"],
      ["delivery", "Delivery", "Materials or plant arriving"],
      ["delay", "Delay", "Something held the job up"],
      ["visitor", "Visitor", "Inspector, client or other visitor"],
    ),
    parent: { module: "projects", label: "Project", required: true },
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "workers", label: "People on site", type: "number", when: is("kind", "daily", "delay"), list: true },
      { name: "weather", label: "Weather", when: is("kind", "daily", "delay") },
      { name: "supplier", label: "Supplier", when: is("kind", "delivery"), required: true },
      { name: "hours_lost", label: "Hours lost", type: "number", when: is("kind", "delay"), required: true },
      { name: "visitor", label: "Who visited?", when: is("kind", "visitor"), required: true },
      { name: "notes", label: "Details", type: "textarea" },
    ],
    statuses: [
      { value: "logged", label: "Logged", tone: "good", closed: true },
      { value: "follow_up", label: "Needs follow-up" },
    ],
    checks: (record) =>
      record.status === "follow_up"
        ? [{ level: "soon", title: "Follow this up", detail: "Mark it as logged when it is dealt with." }]
        : [],
    steps: [
      "Pick the project and the type of entry.",
      "Write what happened the same day.",
      "Flag anything to follow up.",
    ],
  },
  {
    id: "site_safety",
    title: "Site safety",
    one: "safety record",
    description: "Risk assessments, toolbox talks, inspections and incidents.",
    icon: ShieldCheck,
    titleLabel: "Subject",
    kindQuestion: "What do you need to record?",
    kinds: options(
      ["risk_assessment", "Risk assessment", "Risks and safe working method"],
      ["toolbox_talk", "Toolbox talk", "A short safety briefing"],
      ["inspection", "Inspection", "Scaffold, plant or site"],
      ["incident", "Accident or near miss", "Something went wrong"],
    ),
    parent: { module: "projects", label: "Project" },
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "led_by", label: "Done by", required: true, list: true },
      { name: "people", label: "People attending", type: "number", when: is("kind", "toolbox_talk") },
      {
        name: "result",
        label: "Result",
        type: "select",
        when: is("kind", "inspection"),
        required: true,
        options: options(["pass", "Safe to use"], ["fail", "Not safe"]),
      },
      {
        name: "hse_checked",
        label: "Checked if HSE must be told?",
        type: "yesno",
        when: is("kind", "incident"),
        required: true,
      },
      { name: "review_on", label: "Review or repeat on", type: "date", list: true },
      { name: "notes", label: "Details", type: "textarea" },
    ],
    statuses: [
      { value: "open", label: "Open" },
      { value: "done", label: "Done", tone: "good" },
      { value: "archived", label: "Archived", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      const values = record.data;
      if (record.status === "open" && text(values.result) === "fail") {
        checks.push({
          level: "urgent",
          title: "Not safe to use",
          detail: "Keep people away until it is put right and checked again.",
        });
      }
      if (text(values.kind) === "incident" && text(values.hse_checked) !== "yes") {
        checks.push({
          level: "urgent",
          title: "Check if HSE must be told",
          detail: "Some accidents must be reported by law, with short deadlines.",
          source: "https://www.hse.gov.uk/riddor/reportable-incidents.htm",
        });
      }
      if (values.review_on) checks.push(dateCheck("Review", text(values.review_on), today));
      return checks;
    },
    steps: [
      "Choose what you are recording.",
      "Add who did it and when to repeat it.",
      "You are reminded before the review date.",
    ],
  },
];
