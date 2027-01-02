import {
  BadgeCheck,
  Boxes,
  BriefcaseBusiness,
  CalendarSync,
  ChartNoAxesGantt,
  CircleHelp,
  Compass,
  Gift,
  GraduationCap,
  HardHat,
  Heart,
  Library,
  MessageCircle,
  MessagesSquare,
  Network,
  Rocket,
  Star,
  Target,
  UserRoundSearch,
} from "lucide-react";

import { CHECK_ROUTES, contractorClearance, RIGHT_TO_WORK_GUIDE } from "../clearance";
import { daysBetween, formatDate, formatMoney } from "../format";
import type { WorkValues } from "../types";
import { dateCheck, is, num, options, repeatCheck, roundPounds, text } from "./helpers";
import type { WorkCheck, WorkModule } from "./types";

const TABLE = "people_records" as const;
const PERSON = { label: "Employee", required: true };
const NOTES = { name: "notes", label: "Notes", type: "textarea" } as const;
const SCORE = options(["1", "1 – Low"], ["2", "2 – Medium"], ["3", "3 – High"]);
const RATINGS = options(
  ["1", "1 – Needs support"],
  ["2", "2 – Getting there"],
  ["3", "3 – Good"],
  ["4", "4 – Very good"],
  ["5", "5 – Outstanding"],
);

/** What the company spends on someone in a year. */
export const totalReward = (values: WorkValues) =>
  roundPounds(
    num(values.salary) * (1 + num(values.pension_percent) / 100) + num(values.bonus) + num(values.benefits_value),
  );

/** Average of the interview scores that were filled in, out of 5. */
export function interviewScore(values: WorkValues): number | null {
  const scores = ["score_skills", "score_experience", "score_teamwork", "score_problem"]
    .map((name) => num(values[name]))
    .filter((score) => score > 0);
  return scores.length === 0 ? null : Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
}

export const PEOPLE_MODULES: WorkModule[] = [
  {
    id: "journeys",
    table: TABLE,
    access: "hr",
    keepFromAi: true,
    title: "Life & work events",
    one: "event",
    description: "New parents, returning to work, moving house or changing role, with the steps to follow.",
    icon: Compass,
    titleLabel: "Short name",
    titleHelp: "Leave out health details.",
    kindQuestion: "What is happening?",
    kinds: options(
      ["new_parent", "Becoming a parent", "Maternity, paternity or adoption"],
      ["return", "Coming back to work", "After a long absence"],
      ["promotion", "New role", "Promotion or change of job"],
      ["relocation", "Moving", "New home or work location"],
      ["leaving", "Leaving", "Resignation or retirement"],
    ),
    person: PERSON,
    fields: [
      { name: "date", label: "Main date", type: "date", required: true, list: true },
      { name: "leave_start", label: "Leave starts", type: "date", when: is("kind", "new_parent") },
      { name: "risk_check", label: "Risk assessment done?", type: "yesno", when: is("kind", "new_parent") },
      { name: "cover", label: "Cover arranged?", type: "yesno", when: is("kind", "new_parent", "leaving") },
      { name: "meeting", label: "Meeting held?", type: "yesno" },
      { name: "adjustments", label: "Changes to work agreed?", type: "yesno", when: is("kind", "return") },
      {
        name: "pay_updated",
        label: "Pay and contract updated?",
        type: "yesno",
        when: is("kind", "promotion", "relocation"),
      },
      { name: "handover", label: "Handover finished?", type: "yesno", when: is("kind", "leaving") },
      { name: "returned", label: "Equipment returned?", type: "yesno", when: is("kind", "leaving") },
      { name: "exit_talk", label: "Exit conversation held?", type: "yesno", when: is("kind", "leaving") },
    ],
    statuses: [
      { value: "active", label: "In progress" },
      { value: "completed", label: "Finished", tone: "good", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const steps: [name: string, title: string, kinds: string[]][] = [
        ["risk_check", "Do a risk assessment", ["new_parent"]],
        ["meeting", "Meet and agree a plan", ["new_parent", "return", "promotion", "relocation", "leaving"]],
        ["cover", "Arrange cover", ["new_parent", "leaving"]],
        ["adjustments", "Agree any changes to work", ["return"]],
        ["pay_updated", "Update pay and contract", ["promotion", "relocation"]],
        ["handover", "Finish the handover", ["leaving"]],
        ["returned", "Get equipment back", ["leaving"]],
        ["exit_talk", "Hold an exit conversation", ["leaving"]],
      ];
      const days = daysBetween(today, text(values.date));
      return steps
        .filter(([name, , kinds]) => kinds.includes(text(values.kind)) && text(values[name]) !== "yes")
        .map(
          ([, title]): WorkCheck => ({
            level: days < 0 ? "urgent" : "soon",
            title,
            detail:
              days < 0 ? `The date was ${formatDate(text(values.date))}.` : `By ${formatDate(text(values.date))}.`,
          }),
        );
    },
    steps: [
      "Choose what is happening.",
      "The steps that fit it appear for you.",
      "Edit the event to mark each step done.",
    ],
  },
  {
    id: "help_cases",
    table: TABLE,
    access: "hr",
    sharedWithPerson: true,
    selfService: { status: "new" },
    keepFromAi: true,
    title: "HR help desk",
    one: "question",
    description: "Ask HR anything in private. Only HR and the person who asked can see it.",
    icon: CircleHelp,
    titleLabel: "What do you need help with?",
    kindQuestion: "What is it about?",
    kinds: options(
      ["pay", "Pay or pension"],
      ["leave", "Leave or absence"],
      ["contract", "Contract or hours"],
      ["wellbeing", "Wellbeing"],
      ["complaint", "A concern or complaint"],
      ["other", "Something else"],
    ),
    person: { label: "Who is asking?", required: true },
    fields: [
      { name: "details", label: "Tell us more", type: "textarea", required: true },
      { name: "asked_on", label: "Asked on", type: "date", required: true, list: true },
      { name: "reply_by", label: "Reply by", type: "date", staffOnly: true, list: true },
      { name: "handled_by", label: "Handled by", staffOnly: true },
      { name: "answer", label: "Answer", type: "textarea", staffOnly: true },
    ],
    statuses: [
      { value: "new", label: "New" },
      { value: "in_progress", label: "Being looked at" },
      { value: "waiting", label: "Waiting for more details" },
      { value: "solved", label: "Solved", tone: "good", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      const asked = text(record.data.asked_on);
      if (record.data.reply_by) checks.push(dateCheck("Reply", text(record.data.reply_by), today));
      else if (daysBetween(asked, today) > 2) {
        checks.push({ level: "urgent", title: "Waiting for a reply", detail: `Asked on ${formatDate(asked)}.` });
      }
      if (text(record.data.kind) === "complaint") {
        checks.push({
          level: "soon",
          title: "Decide if this is a grievance",
          detail: "Follow a fair process if it is.",
          source: "https://www.acas.org.uk/grievance-procedure-step-by-step",
        });
      }
      return checks;
    },
    steps: ["Say what you need help with.", "HR replies here, in private.", "It is marked solved when you are happy."],
  },
  {
    id: "articles",
    table: TABLE,
    access: "hr",
    everyone: ["published"],
    title: "Help articles",
    one: "article",
    description: "Answers to common questions, so people can help themselves.",
    icon: Library,
    titleLabel: "Question or title",
    kindQuestion: "What is it about?",
    kinds: options(
      ["pay", "Pay"],
      ["leave", "Leave"],
      ["benefits", "Benefits"],
      ["it", "IT & equipment"],
      ["safety", "Health & safety"],
      ["other", "Something else"],
    ),
    fields: [
      { name: "body", label: "Answer", type: "textarea", required: true },
      { name: "review_on", label: "Check it is still right on", type: "date", list: true },
    ],
    statuses: [
      { value: "draft", label: "Draft" },
      { value: "published", label: "Published", tone: "good" },
      { value: "retired", label: "Retired", closed: true },
    ],
    checks: (record, today) => (record.data.review_on ? [dateCheck("Review", text(record.data.review_on), today)] : []),
    steps: [
      "Write the question the way people ask it.",
      "Give a short, plain answer.",
      "Publish it so everyone can read it.",
    ],
  },
  {
    id: "assets",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    title: "Equipment",
    one: "item",
    description: "Laptops, vehicles, tools and keys: who has what, and what to get back.",
    icon: Boxes,
    titleLabel: "Item",
    kindQuestion: "What is it?",
    kinds: options(
      ["computer", "Computer"],
      ["phone", "Phone"],
      ["vehicle", "Vehicle"],
      ["tool", "Tool"],
      ["access", "Keys or access card"],
      ["clothing", "Uniform or safety wear"],
      ["other", "Something else"],
    ),
    person: { label: "Who has it?" },
    fields: [
      { name: "serial", label: "Serial or registration number", list: true },
      { name: "value", label: "Value (£)", type: "money", list: true },
      { name: "issued_on", label: "Given out on", type: "date", list: true },
      { name: "return_by", label: "Return by", type: "date" },
      { name: "mot_due", label: "MOT or service due", type: "date", when: is("kind", "vehicle") },
      NOTES,
    ],
    statuses: [
      { value: "in_stock", label: "In stock" },
      { value: "issued", label: "With someone", tone: "good" },
      { value: "repair", label: "Being repaired" },
      { value: "retired", label: "No longer used", closed: true },
    ],
    checks: (record, today, _parent, context) => {
      const checks: WorkCheck[] = [];
      if (record.status === "issued" && !record.employee_id) {
        checks.push({ level: "soon", title: "Say who has it", detail: "Edit the item to choose a person." });
      }
      if (record.status === "issued" && context?.person?.end_date) {
        const left = context.person.end_date < today;
        checks.push({
          level: left ? "urgent" : "soon",
          title: left ? "Get it back" : "Due back soon",
          detail: `${context.person.first_name} ${left ? "left" : "leaves"} on ${formatDate(context.person.end_date)}.`,
        });
      } else if (record.status === "issued" && record.data.return_by) {
        checks.push(dateCheck("Return", text(record.data.return_by), today));
      }
      if (record.data.mot_due) checks.push(dateCheck("MOT or service", text(record.data.mot_due), today));
      return checks;
    },
    total: { label: "Value of equipment", value: (values) => num(values.value) },
    steps: ["Add each item once.", "Choose who has it.", "When someone leaves, you are told what to get back."],
  },
  {
    id: "contractors",
    table: TABLE,
    access: "hr",
    title: "Contractors & agency",
    one: "contractor",
    description: "People who work for you but are not employees.",
    icon: HardHat,
    titleLabel: "Name or company",
    kindQuestion: "How do they work for you?",
    kinds: options(
      ["own_company", "Own limited company"],
      ["self_employed", "Self-employed"],
      ["agency", "Agency worker"],
    ),
    fields: [
      { name: "role", label: "What do they do?", required: true, list: true },
      { name: "day_rate", label: "Day rate (£)", type: "money", list: true },
      { name: "days", label: "Days agreed", type: "number" },
      { name: "days_used", label: "Days used", type: "number" },
      { name: "agency", label: "Agency", when: is("kind", "agency"), required: true },
      { name: "start_date", label: "Starts", type: "date", required: true },
      { name: "end_date", label: "Ends", type: "date", required: true, list: true },
      {
        name: "tax_status",
        label: "Tax status (IR35)",
        type: "select",
        when: is("kind", "own_company"),
        required: true,
        options: options(
          ["not_checked", "Not checked"],
          ["outside", "Outside the rules"],
          ["inside", "Inside the rules"],
          ["they_decide", "They decide, we are a small company"],
        ),
      },
      { name: "contract_signed", label: "Contract signed?", type: "yesno" },
      {
        name: "card_needed",
        label: "Do they need a skills card for the job, such as CSCS?",
        type: "yesno",
        requiredFor: "construction",
      },
      {
        name: "card_expires",
        label: "Skills card runs out",
        type: "date",
        when: is("card_needed", "yes"),
        required: true,
      },
      { name: "work_check", label: "Right to work checked?", type: "yesno", help: "Do this before they start." },
      {
        name: "check_route",
        label: "How was it checked?",
        type: "select",
        when: is("work_check", "yes"),
        required: true,
        options: Object.entries(CHECK_ROUTES).map(([value, label]) => ({ value, label })),
      },
      { name: "checked_on", label: "Date checked", type: "date", when: is("work_check", "yes"), required: true },
      {
        name: "permission_ends",
        label: "Permission to work ends",
        type: "date",
        when: is("work_check", "yes"),
        help: "Leave empty if there is no limit. Do not enter passport or share code numbers.",
      },
      {
        name: "identity_matched",
        label: "Has someone confirmed the person on site is the person checked?",
        type: "yesno",
        when: is("work_check", "yes"),
      },
    ],
    statuses: [
      { value: "requested", label: "Requested" },
      { value: "working", label: "Working", tone: "good" },
      { value: "finished", label: "Finished", closed: true },
    ],
    checks: (record, today) => {
      const values = record.data;
      const level = record.status === "working" ? "urgent" : "soon";
      const checks: WorkCheck[] = [dateCheck("Contract end", text(values.end_date), today)];
      if (text(values.kind) === "own_company" && text(values.tax_status) === "not_checked") {
        checks.push({
          level,
          title: "Tax status not checked",
          detail: "Find out who must decide, and record the answer.",
          source: "https://www.gov.uk/guidance/understanding-off-payroll-working-ir35",
        });
      }
      if (text(values.contract_signed) !== "yes")
        checks.push({ level, title: "No signed contract", detail: "Get it signed before work starts." });
      if (text(values.card_needed) === "yes" && values.card_expires)
        checks.push(dateCheck("Skills card", text(values.card_expires), today));
      if (values.start_reason) {
        checks.push({
          level: "info",
          title: `Started before they were cleared, agreed by ${text(values.start_reason_by)}`,
          detail: `${formatDate(text(values.start_reason_on))}: ${text(values.start_reason)}`,
        });
      }
      const clearance = contractorClearance(values, today);
      if (clearance.state !== "cleared") {
        checks.push({
          level: clearance.state === "stop" ? "urgent" : "soon",
          title: clearance.state === "stop" ? "Not cleared to work" : "Right to work to check",
          detail: `${clearance.reasons.join(". ")}.`,
          source: RIGHT_TO_WORK_GUIDE,
        });
      }
      if (num(values.days) > 0 && num(values.days_used) > num(values.days)) {
        checks.push({
          level: "urgent",
          title: "Over the days agreed",
          detail: `${num(values.days_used)} of ${num(values.days)} days used.`,
        });
      }
      return checks;
    },
    note: (values) =>
      num(values.day_rate) > 0 && num(values.days) > 0
        ? `This will cost ${formatMoney(num(values.day_rate) * num(values.days))} before VAT.`
        : null,
    total: { label: "Agreed cost", value: (values) => num(values.day_rate) * num(values.days) },
    steps: [
      "Add the person and how they work.",
      "Record the right-to-work check before they start.",
      "You are warned before they finish.",
    ],
  },
  {
    id: "job_openings",
    table: TABLE,
    access: "hr",
    title: "Job openings",
    one: "job opening",
    description: "Jobs you want to fill, with approval, pay range and interview questions.",
    icon: BriefcaseBusiness,
    titleLabel: "Job title",
    kindQuestion: "Why are you hiring?",
    kinds: options(["new", "New role"], ["replacement", "Replacing someone"], ["temporary", "Temporary cover"]),
    fields: [
      { name: "department", label: "Department", list: true },
      { name: "places", label: "How many people?", type: "number", required: true, list: true },
      { name: "salary_from", label: "Salary from (£)", type: "money", list: true },
      { name: "salary_to", label: "Salary to (£)", type: "money" },
      { name: "manager", label: "Hiring manager" },
      { name: "closes_on", label: "Applications close", type: "date", list: true },
      { name: "end_date", label: "Cover ends", type: "date", when: is("kind", "temporary") },
      { name: "must_have", label: "Must have", type: "textarea", help: "Only what the job really needs." },
      {
        name: "questions",
        label: "Interview questions",
        type: "textarea",
        help: "Ask everyone the same ones. One on each line.",
      },
    ],
    statuses: [
      { value: "approval", label: "Needs approval" },
      { value: "open", label: "Open", tone: "good" },
      { value: "interviewing", label: "Interviewing" },
      { value: "filled", label: "Filled", tone: "good", closed: true },
      { value: "cancelled", label: "Cancelled", tone: "bad", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      const values = record.data;
      if (num(values.salary_to) > 0 && num(values.salary_from) > num(values.salary_to))
        checks.push({ level: "urgent", title: "Check the pay range", detail: "The lowest pay is above the highest." });
      if (record.status === "open" && !values.salary_from)
        checks.push({
          level: "soon",
          title: "Add the pay range",
          detail: "Adverts that show pay are fairer and clearer.",
        });
      if (record.status === "interviewing" && !values.questions)
        checks.push({
          level: "soon",
          title: "Write the interview questions",
          detail: "Asking everyone the same ones keeps it fair.",
        });
      if (record.status === "open" && values.closes_on)
        checks.push(dateCheck("Closing date", text(values.closes_on), today));
      return checks;
    },
    steps: [
      "Add the job and get it approved.",
      "Add applicants under Candidates.",
      "Score each interview the same way.",
    ],
  },
  {
    id: "interviews",
    table: TABLE,
    access: "hr",
    title: "Interviews",
    one: "interview",
    description: "Fair, matching score sheets for every candidate.",
    icon: UserRoundSearch,
    titleLabel: "Candidate",
    kindQuestion: "What kind of interview?",
    kinds: options(["phone", "Phone"], ["video", "Video"], ["in_person", "In person"], ["trial", "Work trial or task"]),
    parent: { module: "job_openings", label: "Job opening", required: true },
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "time", label: "Time", type: "time" },
      { name: "interviewers", label: "Interviewers", required: true },
      { name: "score_skills", label: "Skills for the job", type: "select", options: RATINGS },
      { name: "score_experience", label: "Experience", type: "select", options: RATINGS },
      { name: "score_teamwork", label: "Working with others", type: "select", options: RATINGS },
      { name: "score_problem", label: "Solving problems", type: "select", options: RATINGS },
      {
        name: "evidence",
        label: "Evidence for the scores",
        type: "textarea",
        help: "What they said or did. Not age, family, health or background.",
      },
    ],
    statuses: [
      { value: "booked", label: "Booked" },
      { value: "scored", label: "Scored" },
      { value: "progressed", label: "Through to next step", tone: "good", closed: true },
      { value: "not_progressed", label: "Not taken further", closed: true },
    ],
    checks: (record, today) => {
      if (record.status === "booked" && text(record.data.date) < today)
        return [{ level: "soon", title: "Add the scores", detail: "Do it while you remember." }];
      if (record.status === "scored" && !record.data.evidence)
        return [{ level: "soon", title: "Write down the evidence", detail: "You may need to explain your decision." }];
      return [];
    },
    note: (values) => {
      const score = interviewScore(values);
      return score === null ? null : `Average score: ${score} out of 5.`;
    },
    steps: [
      "Pick the job and the candidate.",
      "Score the same four areas for everyone.",
      "Compare the averages before you decide.",
    ],
  },
  {
    id: "reviews",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    title: "Performance reviews",
    one: "review",
    description: "Regular reviews, written fairly and shared when they are ready.",
    icon: Star,
    titleLabel: "Review period",
    titleHelp: "For example, 2026 year end.",
    kindQuestion: "What kind of review?",
    kinds: options(["annual", "Yearly"], ["mid_year", "Mid-year"], ["probation", "End of probation"]),
    person: PERSON,
    fields: [
      { name: "meeting_on", label: "Meeting date", type: "date", required: true, list: true },
      { name: "rating", label: "Overall", type: "select", options: RATINGS, list: true },
      { name: "strengths", label: "What went well", type: "textarea" },
      { name: "improve", label: "What to work on", type: "textarea" },
      { name: "support", label: "Help we will give", type: "textarea" },
      {
        name: "outcome",
        label: "Decision",
        type: "select",
        when: is("kind", "probation"),
        options: options(["passed", "Passed"], ["extended", "Extended"], ["ended", "Not passed"]),
      },
      { name: "their_view", label: "What the employee said", type: "textarea" },
    ],
    statuses: [
      { value: "drafting", label: "Being written" },
      { value: "meeting", label: "Ready to discuss" },
      { value: "shared", label: "Shared with them" },
      { value: "signed", label: "Agreed", tone: "good", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      const values = record.data;
      if (record.status !== "shared") checks.push(dateCheck("Review meeting", text(values.meeting_on), today));
      if (values.rating && !values.strengths && !values.improve)
        checks.push({
          level: "urgent",
          title: "Explain the rating",
          detail: "Add examples, so it is fair and useful.",
        });
      if (num(values.rating) === 1 && !values.support)
        checks.push({
          level: "urgent",
          title: "Say how you will help",
          detail: "Someone who needs support should get a plan.",
        });
      return checks;
    },
    steps: [
      "Start a review and set the meeting.",
      "Write examples, then the rating.",
      "Share it. Only then can they see it.",
    ],
  },
  {
    id: "check_ins",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    title: "Check-ins",
    one: "check-in",
    description: "Short, regular talks. You both see the same notes.",
    icon: MessagesSquare,
    titleLabel: "Main topic",
    kindQuestion: "What kind of talk?",
    kinds: options(
      ["one_to_one", "One to one"],
      ["goals", "Goals"],
      ["wellbeing", "How are you?"],
      ["career", "Career"],
    ),
    person: PERSON,
    fields: [
      { name: "date", label: "Date", type: "date", required: true, list: true },
      { name: "agreed", label: "What you agreed", type: "textarea" },
      { name: "next_on", label: "Next check-in", type: "date", list: true },
    ],
    statuses: [
      { value: "planned", label: "Planned" },
      { value: "done", label: "Done", tone: "good" },
      { value: "archived", label: "Archived", closed: true },
    ],
    checks: (record, today, _parent, context) => {
      if (record.status === "planned") return [dateCheck("Check-in", text(record.data.date), today)];
      const hasLater = context?.records.some(
        (row) =>
          row.module === "check_ins" &&
          row.employee_id === record.employee_id &&
          text(row.data.date) > text(record.data.date),
      );
      return record.data.next_on && !hasLater ? [dateCheck("Next check-in", text(record.data.next_on), today)] : [];
    },
    steps: [
      "Plan a short talk.",
      "Write what you agreed. They can read it.",
      "Set the next date so it keeps happening.",
    ],
  },
  {
    id: "feedback",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    keepFromAi: true,
    title: "Feedback",
    one: "feedback note",
    description: "Helpful notes at any time, not just once a year.",
    icon: MessageCircle,
    titleLabel: "What is it about?",
    kindQuestion: "What kind of feedback?",
    kinds: options(["praise", "Something done well"], ["suggestion", "Something to try"]),
    person: PERSON,
    fields: [
      { name: "from", label: "From", required: true, list: true },
      { name: "date", label: "Date", type: "date", required: true, list: true },
      {
        name: "message",
        label: "Message",
        type: "textarea",
        required: true,
        help: "Say what happened and why it mattered.",
      },
    ],
    statuses: [
      { value: "private", label: "Only managers" },
      { value: "shared", label: "Shared with them", tone: "good", closed: true },
    ],
    steps: ["Choose who it is for.", "Say what happened.", "Share it when you are ready."],
  },
  {
    id: "recognition",
    table: TABLE,
    access: "team",
    everyone: ["shared"],
    title: "Thank yous",
    one: "thank you",
    description: "Celebrate good work where everyone can see it.",
    icon: Heart,
    titleLabel: "What are you thanking them for?",
    kindQuestion: "What is it for?",
    kinds: options(
      ["teamwork", "Teamwork"],
      ["customer", "Great service"],
      ["idea", "A good idea"],
      ["milestone", "Work anniversary"],
      ["extra", "Going the extra mile"],
    ),
    person: { label: "Who is it for?", required: true },
    fields: [
      { name: "person_name", label: "Name to show", required: true, list: true },
      { name: "from", label: "From", required: true, list: true },
      { name: "date", label: "Date", type: "date", required: true, list: true },
    ],
    statuses: [
      { value: "draft", label: "Draft" },
      { value: "shared", label: "Shared with everyone", tone: "good" },
      { value: "archived", label: "Archived", closed: true },
    ],
    steps: ["Choose who to thank.", "Say what they did.", "Share it with everyone."],
  },
  {
    id: "talent_reviews",
    table: TABLE,
    access: "hr",
    title: "Talent reviews",
    one: "talent review",
    description: "Performance and potential side by side. Private to HR.",
    icon: Rocket,
    titleLabel: "Review name",
    titleHelp: "For example, Spring 2027.",
    kindQuestion: "Why are you reviewing them?",
    kinds: options(
      ["planned", "Regular talent review"],
      ["leadership", "Future leaders"],
      ["risk", "Worried they may leave"],
    ),
    person: PERSON,
    fields: [
      { name: "performance", label: "Performance now", type: "select", required: true, options: SCORE, list: true },
      { name: "potential", label: "Potential to grow", type: "select", required: true, options: SCORE, list: true },
      { name: "leaving_risk", label: "Risk of leaving", type: "select", required: true, options: SCORE, list: true },
      { name: "loss_impact", label: "Impact if they left", type: "select", required: true, options: SCORE },
      { name: "evidence", label: "Evidence", type: "textarea", required: true, help: "Facts about work only." },
      { name: "action", label: "What will you do?", type: "textarea" },
      { name: "review_on", label: "Look again on", type: "date", list: true },
    ],
    statuses: [
      { value: "rated", label: "Rated" },
      { value: "agreed", label: "Agreed with other managers", tone: "good" },
      { value: "archived", label: "Archived", closed: true },
    ],
    checks: (record, today) => {
      const checks: WorkCheck[] = [];
      if (num(record.data.leaving_risk) === 3 && num(record.data.loss_impact) === 3 && !record.data.action) {
        checks.push({
          level: "urgent",
          title: "Plan how to keep them",
          detail: "They may leave, and it would hurt the business.",
        });
      }
      if (record.data.review_on) checks.push(dateCheck("Talent review", text(record.data.review_on), today));
      return checks;
    },
    steps: [
      "Rate performance and potential.",
      "Talk it through with other managers.",
      "See everyone on the talent grid.",
    ],
  },
  {
    id: "succession",
    table: TABLE,
    access: "hr",
    title: "Succession plans",
    one: "succession plan",
    description: "Who could step in to your most important jobs. Private to HR.",
    icon: Network,
    titleLabel: "Job",
    kindQuestion: "What kind of job is it?",
    kinds: options(["leadership", "Leadership"], ["specialist", "Specialist"], ["critical", "Hard to replace"]),
    person: { label: "Who does it now?" },
    fields: [
      { name: "ready_now", label: "Ready now", placeholder: "Names", list: true },
      { name: "ready_later", label: "Ready in 1 to 2 years", placeholder: "Names", list: true },
      { name: "gaps", label: "What they need to learn", type: "textarea" },
      { name: "review_on", label: "Look again on", type: "date", list: true },
    ],
    statuses: [
      { value: "active", label: "Active" },
      { value: "covered", label: "Covered", tone: "good" },
      { value: "archived", label: "Archived", closed: true },
    ],
    checks: (record, today, _parent, context) => {
      const checks: WorkCheck[] = [];
      if (!record.data.ready_now) {
        checks.push({
          level: record.data.ready_later ? "soon" : "urgent",
          title: record.data.ready_later ? "Nobody is ready now" : "No one could step in",
          detail: context?.person?.end_date
            ? `${context.person.first_name} leaves on ${formatDate(context.person.end_date)}.`
            : "Choose someone to develop, or plan to hire.",
        });
      }
      if (record.data.review_on) checks.push(dateCheck("Succession review", text(record.data.review_on), today));
      return checks;
    },
    steps: [
      "Add your most important jobs.",
      "Name who could do them now or later.",
      "Build their training around the gaps.",
    ],
  },
  {
    id: "skills",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    selfService: { status: "claimed", canEdit: true },
    title: "Skills",
    one: "skill",
    description: "What people can do, and what they want to do more of.",
    icon: BadgeCheck,
    titleLabel: "Skill",
    kindQuestion: "What kind of skill?",
    kinds: options(
      ["technical", "Job skill"],
      ["certificate", "Certificate or licence"],
      ["people", "Working with people"],
      ["language", "Language"],
    ),
    person: PERSON,
    fields: [
      {
        name: "level",
        label: "Level",
        type: "select",
        required: true,
        list: true,
        options: options(
          ["1", "1 – Learning"],
          ["2", "2 – Can do with help"],
          ["3", "3 – Can do alone"],
          ["4", "4 – Can teach others"],
        ),
      },
      { name: "expires_on", label: "Expires", type: "date", when: is("kind", "certificate"), list: true },
      { name: "wants_more", label: "Want to use it more?", type: "yesno", list: true },
    ],
    statuses: [
      { value: "claimed", label: "Added" },
      { value: "confirmed", label: "Confirmed by manager", tone: "good" },
      { value: "retired", label: "No longer used", closed: true },
    ],
    checks: (record, today) =>
      record.data.expires_on ? [dateCheck("Certificate renewal", text(record.data.expires_on), today)] : [],
    steps: ["Add a skill and level.", "A manager confirms it.", "See gaps on the skills map."],
  },
  {
    id: "development",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    selfService: { status: "planned", canEdit: true },
    title: "Development plans",
    one: "development step",
    description: "Where someone wants to go, and the steps to get there.",
    icon: Target,
    titleLabel: "What do you want to achieve?",
    kindQuestion: "How will you get there?",
    kinds: options(
      ["course", "Course"],
      ["mentor", "Mentor"],
      ["project", "Project or stretch task"],
      ["shadowing", "Shadowing someone"],
      ["qualification", "Qualification"],
    ),
    person: PERSON,
    fields: [
      { name: "target", label: "Finish by", type: "date", required: true, list: true },
      { name: "mentor", label: "Mentor", when: is("kind", "mentor", "shadowing"), required: true },
      { name: "cost", label: "Cost (£)", type: "money", when: is("kind", "course", "qualification") },
      { name: "why", label: "Why it matters", type: "textarea" },
    ],
    statuses: [
      { value: "planned", label: "Planned" },
      { value: "doing", label: "Doing it" },
      { value: "achieved", label: "Achieved", tone: "good", closed: true },
      { value: "stopped", label: "Stopped", closed: true },
    ],
    checks: (record, today) => [dateCheck("Development step", text(record.data.target), today)],
    steps: ["Write what you want to achieve.", "Choose how you will get there.", "Talk about it at your check-ins."],
  },
  {
    id: "training_courses",
    table: TABLE,
    access: "hr",
    everyone: ["available"],
    title: "Training library",
    one: "training course",
    description: "Courses your people can take.",
    icon: Library,
    titleLabel: "Course name",
    kindQuestion: "How is it taught?",
    kinds: options(
      ["online", "Online"],
      ["classroom", "In person"],
      ["reading", "Read and confirm"],
      ["on_job", "On the job"],
    ),
    fields: [
      { name: "minutes", label: "How long (minutes)", type: "number", list: true },
      { name: "required", label: "Must everyone do it?", type: "yesno", required: true, list: true },
      {
        name: "repeat_months",
        label: "Repeat every (months)",
        type: "number",
        min: 1,
        max: 120,
        help: "Leave empty if once is enough.",
        list: true,
      },
      { name: "link", label: "Web link", when: is("kind", "online") },
      { name: "about", label: "What you will learn", type: "textarea" },
    ],
    statuses: [
      { value: "draft", label: "Draft" },
      { value: "available", label: "Available", tone: "good" },
      { value: "retired", label: "Retired", closed: true },
    ],
    steps: ["Add a course.", "Say who must do it and how often.", "Assign it to people."],
  },
  {
    id: "training",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    title: "Training records",
    one: "training record",
    description: "Who has done what, and when it runs out.",
    icon: GraduationCap,
    titleLabel: "Record name",
    titleHelp: "For example, Fire safety 2027.",
    kindQuestion: "Why are they doing it?",
    kinds: options(["required", "Required for the job"], ["development", "To develop"], ["refresher", "Refresher"]),
    person: PERSON,
    parent: { module: "training_courses", label: "Course", required: true },
    fields: [
      { name: "due_on", label: "Finish by", type: "date", required: true, list: true },
      { name: "completed_on", label: "Completed on", type: "date", list: true },
      { name: "score", label: "Score (%)", type: "number", max: 100 },
    ],
    statuses: [
      { value: "assigned", label: "To do" },
      { value: "started", label: "Started" },
      { value: "completed", label: "Completed", tone: "good" },
      { value: "archived", label: "Archived", closed: true },
    ],
    checks: (record, today, parent, context) => {
      if (record.status !== "completed") return [dateCheck("Training", text(record.data.due_on), today)];
      if (!record.data.completed_on)
        return [
          {
            level: "soon",
            title: "Add the date it was completed",
            detail: "It is needed to work out when to repeat it.",
          },
        ];
      const months = num(parent?.data.repeat_months);
      if (months === 0) return [];
      const redone = context?.records.some(
        (row) =>
          row.module === "training" &&
          row.id !== record.id &&
          row.employee_id === record.employee_id &&
          row.parent_id === record.parent_id &&
          text(row.data.due_on) > text(record.data.completed_on),
      );
      return redone ? [] : [repeatCheck("Refresher", record.data.completed_on, months, today)];
    },
    steps: ["Choose the person and course.", "Add the date they finished.", "You are told when it needs repeating."],
  },
  {
    id: "opportunities",
    table: TABLE,
    access: "hr",
    everyone: ["open"],
    title: "Opportunities",
    one: "opportunity",
    description: "Projects, mentoring and jobs open to your own people first.",
    icon: Compass,
    titleLabel: "Title",
    kindQuestion: "What are you offering?",
    kinds: options(
      ["project", "Short project"],
      ["secondment", "Time in another team"],
      ["mentoring", "Mentoring"],
      ["job", "Internal job"],
    ),
    fields: [
      { name: "skills", label: "Skills needed", placeholder: "Separate with commas", list: true },
      { name: "hours", label: "Hours a week", type: "number", when: is("kind", "project", "mentoring"), list: true },
      { name: "contact", label: "Who to talk to", required: true, list: true },
      { name: "closes_on", label: "Closes on", type: "date", list: true },
      { name: "about", label: "About it", type: "textarea", required: true },
    ],
    statuses: [
      { value: "draft", label: "Draft" },
      { value: "open", label: "Open to everyone", tone: "good" },
      { value: "filled", label: "Filled", tone: "good", closed: true },
      { value: "closed", label: "Closed", closed: true },
    ],
    checks: (record, today) =>
      record.status === "open" && record.data.closes_on
        ? [dateCheck("Closing date", text(record.data.closes_on), today)]
        : [],
    steps: ["Describe the opportunity.", "List the skills. Matching people are shown.", "Open it to everyone."],
  },
  {
    id: "shift_offers",
    table: TABLE,
    access: "team",
    sharedWithPerson: true,
    selfService: { status: "offered" },
    title: "Shift swaps",
    one: "shift offer",
    description: "Cannot work a shift? Offer it, and a manager finds cover.",
    icon: CalendarSync,
    titleLabel: "Which shift?",
    kindQuestion: "What do you want to do?",
    kinds: options(["give", "Give it away"], ["swap", "Swap it for another"], ["change", "Change the time"]),
    person: PERSON,
    fields: [
      { name: "date", label: "Shift date", type: "date", required: true, list: true },
      { name: "start", label: "Starts", type: "time", required: true, list: true },
      { name: "end", label: "Ends", type: "time", required: true },
      { name: "want_instead", label: "What would suit you?", when: is("kind", "swap", "change"), required: true },
      { name: "covered_by", label: "Covered by", staffOnly: true, list: true },
    ],
    statuses: [
      { value: "offered", label: "Needs cover" },
      { value: "covered", label: "Covered", tone: "good", closed: true },
      { value: "refused", label: "Not possible", tone: "bad", closed: true },
    ],
    checks: (record, today) => {
      const days = daysBetween(today, text(record.data.date));
      if (days < 0)
        return [{ level: "urgent", title: "The shift has passed", detail: "Mark it covered or not possible." }];
      return [
        {
          level: days <= 3 ? "urgent" : "soon",
          title: "Find cover",
          detail: `The shift is on ${formatDate(text(record.data.date))}. Change it on the rota once agreed.`,
        },
      ];
    },
    steps: ["Say which shift you cannot do.", "A manager finds cover.", "The manager updates the rota."],
  },
  {
    id: "reward_statements",
    table: TABLE,
    access: "hr",
    sharedWithPerson: true,
    title: "Reward statements",
    one: "reward statement",
    description: "Show someone everything they get, not just their salary.",
    icon: Gift,
    titleLabel: "Statement name",
    titleHelp: "For example, 2026 to 2027.",
    kindQuestion: "Why are you making it?",
    kinds: options(["yearly", "Yearly statement"], ["offer", "Job offer"], ["change", "Pay change"]),
    person: PERSON,
    fields: [
      { name: "salary", label: "Yearly salary (£)", type: "money", required: true, list: true },
      { name: "pension_percent", label: "Employer pension (%)", type: "number", max: 100 },
      { name: "bonus", label: "Bonus (£)", type: "money" },
      { name: "benefits_value", label: "Value of other benefits (£)", type: "money" },
      { name: "holiday_days", label: "Holiday days", type: "number" },
      { name: "message", label: "Personal message", type: "textarea" },
    ],
    statuses: [
      { value: "draft", label: "Draft" },
      { value: "shared", label: "Shared with them", tone: "good", closed: true },
    ],
    note: (values) => (totalReward(values) > 0 ? `Worth ${formatMoney(totalReward(values))} a year in total.` : null),
    total: { label: "Total reward", value: totalReward },
    steps: ["Enter pay, pension and benefits.", "The total is worked out for you.", "Share it so they can see it."],
  },
  {
    id: "planned_roles",
    table: TABLE,
    access: "hr",
    title: "Planned roles",
    one: "planned role",
    description: "Jobs you may add or remove. They feed the workforce plan.",
    icon: ChartNoAxesGantt,
    titleLabel: "Job title",
    kindQuestion: "What is the change?",
    kinds: options(["add", "Add a role"], ["remove", "Remove a role"]),
    fields: [
      { name: "department", label: "Department", list: true },
      { name: "salary", label: "Yearly salary (£)", type: "money", required: true, list: true },
      { name: "start_date", label: "From", type: "date", required: true, list: true },
      {
        name: "plan",
        label: "Which plan is it in?",
        type: "select",
        required: true,
        list: true,
        options: options(
          ["expected", "Every plan"],
          ["growth", "Growth plan only"],
          ["cautious", "Cautious plan only"],
        ),
      },
      NOTES,
    ],
    statuses: [
      { value: "idea", label: "Idea" },
      { value: "approved", label: "Approved", tone: "good" },
      { value: "dropped", label: "Dropped", closed: true },
      { value: "completed", label: "Done", tone: "good", closed: true },
    ],
    steps: ["Add roles you may need.", "Choose which plan they belong to.", "Compare the cost on the workforce plan."],
  },
];
