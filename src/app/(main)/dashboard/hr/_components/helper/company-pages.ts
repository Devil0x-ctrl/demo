import { getEmployerChecks } from "@/lib/hr/employer-check";
import { daysBetween, formatDate, formatMoney, formatMoneyWhole, startOfWeek } from "@/lib/hr/format";
import { findIndustry } from "@/lib/hr/industries";
import { invoiceBalance, isOverdue } from "@/lib/hr/invoice";
import { managedMoney, rentAccounts } from "@/lib/hr/lettings/money";
import { SAFETY_COLUMNS, safetyProperties, safetyRow } from "@/lib/hr/lettings/safety";
import {
  approvedLeaveBetween,
  currentPayRate,
  fullName,
  getAttentionItems,
  isCurrentEmployee,
  latestRightToWork,
  leaveBalance,
} from "@/lib/hr/metrics";
import { workforcePlan } from "@/lib/hr/planning";
import { getReadiness } from "@/lib/hr/readiness";
import { getWorkIssues, num, text, workUrl } from "@/lib/hr/work";

import type { Part } from "./find-part";
import { many, sectorWords } from "./sector-words";
import type { HelpStep, HelpWriter, Situation } from "./types";

const HR = "/dashboard/hr";
const step = (on: Part | Part[], words: string): HelpStep => ({ on, text: words });
const staff = ({ data }: Situation) => data.employees.filter((person) => isCurrentEmployee(person));
const personIn = ({ data }: Situation, id: string) => fullName(data.employees.find((person) => person.id === id));
const inDays = (days: number) => ["today", "tomorrow"][days] ?? `in ${days} days`;

function startsWhen(starts: string | null, today: string): string {
  if (!starts) return "has no start date";
  const days = daysBetween(today, starts);
  return days < 0 ? "has already started" : `starts ${inDays(days)}`;
}

function shiftsAhead({ data, today }: Situation): string {
  const count = data.shifts.filter((row) => row.status === "published" && row.starts_at.slice(0, 10) >= today).length;
  return count === 0
    ? "No shifts are planned for you yet."
    : `${many(count, "shift is", "shifts are")} planned for you.`;
}

const home: HelpWriter = (s) => {
  const { data, can, industry, today } = s;
  if (!can.review && !can.viewWork) {
    return {
      title: "This is your own page",
      what: "Book leave, clock in, see your shifts and claim money back. You only see your own things here.",
      now: s.ownEmployeeId ? shiftsAhead(s) : null,
      steps: [
        step("actions", "The quickest way to what people ask for most."),
        step(["summary", { card: "Needs attention" }], "A short summary of your own work."),
      ],
      question: "Who is off in the next two weeks?",
    };
  }
  const waiting = getAttentionItems(data);
  const issues = can.viewWork ? getWorkIssues(data, industry, today) : [];
  const [issue] = issues;
  const first = issue ? `“${issue.record.title.trim()}”: ${issue.title}` : waiting[0]?.title;
  return {
    title: "What needs you today?",
    what: "Your company on one page. It looks through every record for you and puts what is late or missing first.",
    now: first ? `${first}.` : "Nothing is waiting for you.",
    steps: [
      step(
        { card: "Needs attention" },
        "Your to-do list. It writes itself from your records. Press a line to go there.",
      ),
      step(
        { card: "Needs you" },
        "Your to-do list. It writes itself from your records. You can often say yes right here.",
      ),
      step("summary", "The main figures, worked out just now."),
      step(
        { card: findIndustry(industry)?.label ?? "" },
        "Your own kind of work. Anything to sort out is counted for you.",
      ),
      step([{ card: "How things are going" }, { card: "Headcount" }], "How things have changed over the last months."),
    ],
    question: "What needs attention today?",
    action: issue ? { label: "Sort out the first one", href: workUrl(issue.module.id, issue.record.id) } : null,
  };
};

const employees: HelpWriter = (s) => {
  if (!s.can.manageHr && !s.can.payroll) {
    const team = staff(s).filter((person) => person.id !== s.ownEmployeeId);
    return {
      title: s.can.review ? "Who is in your team?" : "Is your own record right?",
      what: s.can.review
        ? "The people who report to you, and your own record. Other teams are private."
        : "Your job, manager and start date, as the company has them. You cannot see anyone else's.",
      now: s.can.review ? `${many(team.length, "person reports", "people report")} to you.` : null,
      steps: [
        step("summary", "Only the people you may see are counted."),
        step("row", "Something wrong? Ask HR to change it."),
      ],
    };
  }
  const people = staff(s);
  const probation = people.filter((person) => person.employment_status === "probation");
  return {
    title: "Who works here?",
    what: "Everyone's job, manager and start date. Leave, pay, shifts and training all use this one list, so you type it once.",
    now: `${many(people.length, "person works", "people work")} here${probation.length > 0 ? `, and ${probation.length === 1 ? `${fullName(probation[0])} is` : `${probation.length} are`} on probation` : ""}.`,
    steps: [
      step("summary", "How many people you have, who is off today and who is still on probation."),
      step("row", "One line for each person. Press Edit to change their job or manager."),
      ...(s.can.manageHr
        ? [
            step(
              { button: "Add employee" },
              "Add someone new. Job titles and places that suit your business are suggested as you type.",
            ),
          ]
        : []),
    ],
    question: "How many people work here?",
  };
};

const onboarding: HelpWriter = ({ data, today }) => {
  const open = data.onboarding_tasks.filter((task) => !task.completed_at);
  const late = open.filter((task) => task.due_on && task.due_on < today).length;
  return {
    title: "Is someone starting or leaving?",
    what: "A ready-made checklist for the first and last days, so nothing is forgotten. It adds tasks that suit your kind of business.",
    now:
      open.length > 0
        ? `${many(open.length, "task is", "tasks are")} still to do${late > 0 ? `, and ${late} ${late === 1 ? "is" : "are"} late` : ""}.`
        : "Every task is done.",
    steps: [
      step("summary", "How many checklists are running, and which tasks are late."),
      step(
        { button: "Start checklist" },
        "Choose the person and their first or last day. The dates are filled in for you.",
      ),
      step({ button: "Add task" }, "Add something extra for one person, such as a uniform."),
    ],
  };
};

const orgChart: HelpWriter = (s) => {
  const people = staff(s);
  const top = people.filter((person) => !people.some((row) => row.id === person.manager_employee_id));
  return {
    title: "Who reports to whom?",
    what: "The chart draws itself from each person's line manager. Nobody has to keep a drawing up to date.",
    now: `${many(people.length, "person", "people")}, with ${top.map(fullName).join(" and ")} at the top.`,
    steps: [
      step({ card: "Reporting lines" }, "Press the arrow next to a name to open or close their team."),
      step({ button: "Change managers" }, "Change someone's manager and the chart moves them."),
    ],
    question: "How many people work here?",
  };
};

const surveys: HelpWriter = ({ data, can }) => {
  const open = data.surveys.filter((row) => row.status === "open");
  return {
    title: "How do people really feel?",
    what: "Short surveys without names. Scores only show once five people have answered, so nobody can be picked out.",
    now: open.length > 0 ? `“${open[0].title}” is open until ${formatDate(open[0].closes_on)}.` : "No survey is open.",
    steps: [
      ...(can.manageHr
        ? [step({ button: "Quick check" }, "Pick a ready-made survey. Read it, then open it to everyone.")]
        : []),
      step(
        { card: open[0]?.title ?? data.surveys[0]?.title ?? "" },
        "Each survey has its own card, with the answers or the scores.",
      ),
    ],
  };
};

const recruitment: HelpWriter = ({ data }) => {
  const offer = data.candidates.find((row) => row.stage === "offer");
  const active = data.candidates.filter((row) => !["hired", "rejected"].includes(row.stage)).length;
  return {
    title: "Who has applied?",
    what: "Everyone who wants to work for you, and how far they have got. Press Hire and their employee record is made for you.",
    now: offer
      ? `${offer.first_name} ${offer.last_name} has an offer for ${offer.role_title}.`
      : `${many(active, "person is", "people are")} in progress.`,
    steps: [
      step("summary", "How many people are in progress, and how many have an offer."),
      step(
        offer ? { card: `${offer.first_name} ${offer.last_name}` } : "summary",
        "Each person has a card. Move them along, or hire them in one click.",
      ),
      step({ button: "Add candidate" }, "Add someone who has applied."),
    ],
    question: "Which interviews need scores?",
  };
};

const performance: HelpWriter = (s) => {
  const open = s.data.performance_goals.filter((goal) => !["completed", "cancelled"].includes(goal.status));
  const next = open
    .filter((goal) => goal.due_on)
    .sort((a, b) => text(a.due_on).localeCompare(text(b.due_on)))
    .at(0);
  return {
    title: "What is everyone working towards?",
    what: "Goals you agree with each person. Keeping them up to date makes the yearly review quick and fair.",
    now: next ? `“${next.title}” is ${next.progress}% done, and due ${formatDate(next.due_on)}.` : "No goals are open.",
    steps: [
      step("summary", "Goals that are open, late and finished."),
      step(
        "row",
        s.can.review ? "Press Update to change how far someone has got." : "Each goal, and how far you have got.",
      ),
      step({ button: "Add goal" }, "Agree a new goal. Ideas that suit your business are suggested."),
    ],
    question: s.can.review ? "Which reviews are due?" : undefined,
  };
};

const skillsMap: HelpWriter = (s) => ({
  title: "What if one person is away?",
  what: `It shows which skills only one person has. Useful when only one of you can ${sectorWords(s.industry).skill}.`,
  now: `${many(new Set(s.data.people_records.filter((row) => row.module === "skills").map((row) => row.title.trim())).size, "skill is", "skills are")} recorded.`,
  steps: [
    step("summary", "Look at Only one person can do. That is your risk."),
    step("row", "Each skill with everyone who has it. The number is their level, from 1 to 4."),
    step(
      { card: "Who fits your opportunities" },
      "It compares skills with the chances you have open, and suggests people.",
    ),
  ],
  question: "Which skills does only one person have?",
});

const talentGrid: HelpWriter = ({ data }) => {
  const rated = data.people_records.filter((row) => row.module === "talent_reviews").length;
  return {
    title: "Who could lead next?",
    what: "Nine boxes. Further right means doing better now, and higher up means they could go further. Only HR and the CEO can see it.",
    now: `${many(rated, "person has", "people have")} been rated.`,
    steps: [
      step("summary", "Future leaders, people who might leave and people who need support."),
      step({ card: "Potential and performance" }, "Each box has an idea for what to do next with the people in it."),
      step({ button: "Add or change ratings" }, "Ratings are kept on the talent reviews page."),
    ],
  };
};

const leave: HelpWriter = (s) => {
  const { data, can, today, ownEmployeeId } = s;
  const waiting = data.leave_requests.filter((row) => row.status === "pending");
  const [next] = waiting;
  const annual = data.leave_types.find((row) => row.annual_allowance_days !== null);
  let now = `${many(approvedLeaveBetween(data, today, today).length, "person is", "people are")} off today. Nothing is waiting.`;
  if (!can.review && ownEmployeeId && annual) {
    now = `You have ${leaveBalance(data, ownEmployeeId, annual.id).remaining} days of ${annual.name.toLowerCase()} left this year.`;
  } else if (next) {
    now = `${personIn(s, next.employee_id)} has asked for ${many(Number(next.requested_days), "day")} from ${formatDate(next.starts_on)}.${waiting.length > 1 ? ` ${waiting.length - 1} more ${waiting.length === 2 ? "is" : "are"} waiting.` : ""}`;
  }
  return {
    title: "Who is off, and when?",
    what: "People ask for leave here and a manager says yes or no. Weekends and bank holidays are left out of the count for you.",
    now,
    steps: [
      step("summary", "How many requests are waiting, and who is off today."),
      step(
        next ? [{ record: next.id }, "row"] : "row",
        can.review
          ? "Approve or decline with one press. It warns you if someone goes over their days."
          : "Each request and its answer.",
      ),
      step({ button: "Request leave" }, "Choose the dates. The days are counted for you."),
      step({ button: "Add to my calendar" }, "See leave and shifts in Google, Outlook or Apple."),
    ],
    question: "Who is off in the next two weeks?",
  };
};

const rota: HelpWriter = (s) => {
  const { data, can, industry, today } = s;
  const week = startOfWeek(today);
  const upcoming = data.shifts.filter((row) => row.starts_at.slice(0, 10) >= week && row.status !== "cancelled");
  const drafts = upcoming.filter((row) => row.status === "draft").length;
  return {
    title: "Who is working this week?",
    what: `Plan who is where: ${sectorWords(industry).places}. It stops you booking someone twice or while they are on leave.`,
    now: `${many(upcoming.length, "shift is", "shifts are")} planned from this week on${drafts > 0 && can.review ? `, and ${drafts} ${drafts === 1 ? "is a draft" : "are drafts"} nobody can see yet` : ""}.`,
    steps: [
      step(
        { card: "Week of" },
        "One line for each person and one column for each day. Use the arrows to change the week.",
      ),
      ...(can.review
        ? [
            step({ button: "Fill the week" }, "Choose a team and the hours, and it fills the whole week at once."),
            step({ button: "Publish" }, "Drafts are private. Publish when you are ready for people to see them."),
          ]
        : []),
    ],
    question: "Who is off in the next two weeks?",
  };
};

const shifts: HelpWriter = ({ data, can, today }) => {
  const next = data.shifts
    .filter((row) => row.status === "published" && row.starts_at.slice(0, 10) >= today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .at(0);
  return {
    title: "When is each shift?",
    what: "Every shift in one list, so you can find, change or cancel one quickly. Use the rota to see a whole week.",
    now: next
      ? `The next shift is on ${formatDate(next.starts_at.slice(0, 10))}${next.location ? ` at ${next.location}` : ""}.`
      : "No shifts are coming up.",
    steps: [
      step("summary", "Shifts coming up, and drafts nobody can see yet."),
      step("row", can.review ? "Press Edit to change the time or place." : "The day, the time and the place."),
      step({ button: "Add to my calendar" }, "See shifts in Google, Outlook or Apple."),
    ],
    question: can.reviewTimesheets ? "Who worked the most hours lately?" : undefined,
  };
};

const attendance: HelpWriter = ({ data, can }) => {
  const waiting = data.timesheets.filter((row) => row.status === "submitted");
  return {
    title: "How many hours did people work?",
    what: "People clock in on any phone or type their hours. Approved hours go straight into the pay run.",
    now:
      waiting.length > 0
        ? `${many(waiting.length, "timesheet is", "timesheets are")} waiting for approval.`
        : "Every timesheet has been looked at.",
    steps: [
      step([{ card: "Your time clock" }, { card: "You are clocked in" }], "One press to start, one press to stop."),
      step(
        waiting[0] ? [{ record: waiting[0].id }, "row"] : "row",
        can.reviewTimesheets
          ? "Check the hours, then approve them or send them back with a note."
          : "Your hours, and whether they are approved.",
      ),
      step({ button: "Record hours" }, "Forgot to clock in? Type the hours here."),
    ],
    question: can.reviewTimesheets ? "Who worked the most hours lately?" : undefined,
  };
};

const payroll: HelpWriter = (s) => {
  const noRate = staff(s).filter((person) => !currentPayRate(s.data, person.id));
  const hours = s.data.timesheets.filter((row) => row.status === "submitted").length;
  const [draft] = s.data.pay_runs.filter((run) => ["draft", "review"].includes(run.status));
  let now = "Everyone has a pay rate and all hours are approved.";
  if (noRate.length > 0)
    now = `${noRate.map(fullName).join(", ")} ${noRate.length === 1 ? "has" : "have"} no pay rate.`;
  else if (hours > 0) now = `${many(hours, "timesheet needs", "timesheets need")} approving before you pay people.`;
  else if (draft) now = `The pay run for ${formatDate(draft.pay_date)} is not approved yet.`;
  return {
    title: "Ready to pay people?",
    what: "It adds up everyone's pay before tax from their rate, hours and leave. Your payroll software then works out the tax.",
    now,
    steps: [
      step("summary", "Check Hours awaiting approval first. Hours that are not approved are not paid."),
      step({ button: "New pay run" }, "Choose the dates. It adds up each person and warns you about anything missing."),
      step({ card: "Pay runs" }, "Check the figures and approve. After that it is locked, so nobody can change it."),
    ],
    question: "What should I fix before pay day?",
  };
};

const payRates: HelpWriter = (s) => {
  const people = staff(s);
  const noRate = people.filter((person) => !currentPayRate(s.data, person.id));
  return {
    title: "What is everyone paid?",
    what: "Each person's salary or hourly rate, and the day it starts. Old rates are kept, so you can always look back.",
    now:
      noRate.length > 0
        ? `${noRate.map(fullName).join(", ")} ${noRate.length === 1 ? "has" : "have"} no rate yet.`
        : `All ${people.length} people have a rate.`,
    steps: [
      step("summary", "Yearly salaries added up, and anyone without a rate."),
      step("row", "What each person is paid today."),
      step({ button: "Set pay rate" }, "Giving a rise? Add a new rate with its start date. Nothing is lost."),
    ],
    question: "How much would a 3% pay rise cost?",
  };
};

const payReview: HelpWriter = (s) => {
  const salaries = staff(s).reduce((sum, person) => sum + num(currentPayRate(s.data, person.id)?.annual_salary), 0);
  return {
    title: "Can you afford a pay rise?",
    what: "Try a rise for everyone, change it for anyone, and watch the cost. Nothing changes until you press apply.",
    now: `Salaries are ${formatMoneyWhole(salaries)} a year before any rise.`,
    steps: [
      step({ card: "Your plan" }, "Type a rise for everyone and the most you can spend."),
      step("summary", "The extra cost a year, and how much budget is left."),
      step("row", "Give one person more or less. The totals change straight away."),
      step({ button: "Apply new pay" }, "Only this button changes pay, from the date you choose."),
    ],
    question: "How much would a 3% pay rise cost?",
  };
};

const expenses: HelpWriter = (s) => {
  const waiting = s.data.expenses.filter((row) => row.status === "submitted");
  const [first] = waiting;
  return {
    title: "Did someone spend their own money?",
    what: `People claim back what they spent on work, like ${sectorWords(s.industry).spending}. A manager says yes, then it is paid.`,
    now: first
      ? `${personIn(s, first.employee_id)} is waiting for ${formatMoney(Number(first.amount))}.${waiting.length > 1 ? ` ${waiting.length - 1} more to look at.` : ""}`
      : "No claims are waiting.",
    steps: [
      step("summary", "Money waiting for a yes, and money still to pay back."),
      step(
        first ? [{ record: first.id }, "row"] : "row",
        s.can.reviewExpenses ? "Approve it, or reject it and say why." : "Your claims and their answers.",
      ),
      step({ button: "New claim" }, "Add what was bought, the amount and why."),
    ],
  };
};

const benefits: HelpWriter = ({ data, can }) => {
  const active = data.benefits.filter((row) => row.is_active);
  return {
    title: "What do people get on top of pay?",
    what: "Pension, health cover, cycle to work and more. Everyone can see what they can have.",
    now: `You offer ${many(active.length, "benefit")}.`,
    steps: [
      step("summary", "What you offer, and what it costs each month."),
      step("row", "Who each one is for."),
      ...(can.manageHr ? [step({ button: "Add benefit" }, "Add a new one. You can pause it at any time.")] : []),
    ],
  };
};

const workforce: HelpWriter = ({ data, today }) => {
  const plan = workforcePlan(data, "expected", 20, today);
  return {
    title: "What will your team cost next year?",
    what: "Compare three plans: expected, growth and cautious. See the people and the cost before you hire anyone.",
    now: `You go from ${plan[0].people} to ${plan[11].people} people in the expected plan.`,
    steps: [
      step("summary", "People and cost over the next 12 months."),
      step(
        [{ card: "Expected plan" }, { card: "Growth plan" }, { card: "Cautious plan" }],
        "Switch between the three plans. The chart shows each month.",
      ),
      step({ button: "Add or change planned roles" }, "Add the jobs you might fill. They feed this page."),
    ],
    question: "Compare the cost of each workforce plan",
  };
};

const cashFlow: HelpWriter = ({ data }) => {
  const owed = data.invoices
    .filter((row) => row.status === "issued")
    .reduce((sum, row) => sum + invoiceBalance(row), 0);
  return {
    title: "Will there be enough in the bank?",
    what: "Money coming in from invoices and going out for bills and wages, for the next 13 weeks.",
    now: `Customers owe you ${formatMoney(owed)}, and that is counted in.`,
    steps: [
      step({ card: "Your figures" }, "Type what is in the bank today. Check the wages and the pay day."),
      step("summary", "Lowest point is the one to watch. Below zero means you run out of money that week."),
      step({ card: "Week by week" }, "See which week it happens, so you can chase an invoice or move a bill in time."),
    ],
    question: "Which bills are due or look wrong?",
  };
};

const employerCheck: HelpWriter = ({ data, today }) => {
  const checks = getEmployerChecks(data, today);
  const failed = checks.filter((check) => !check.passed);
  return {
    title: "Are you following UK employment law?",
    what: "It reads your records and looks for gaps in the main rules for employers. It is a guide, not legal advice.",
    now: failed[0]
      ? `${many(failed.length, "thing")} to look at, starting with ${failed[0].title.toLowerCase()}.`
      : `All ${checks.length} checks look good.`,
    steps: [
      step({ card: `${checks.length - failed.length} of` }, "Your score. It changes by itself when you fix something."),
      step(
        failed[0] ? { card: failed[0].title } : { card: checks[0].title },
        "Each check says what is missing, who it is about and where to fix it. The official rule is linked.",
      ),
      step(
        { card: "Six-month reviews" },
        "People can claim unfair dismissal after six months, so it tells you before that day.",
      ),
    ],
    question: "How do I dismiss someone fairly?",
  };
};

const clearedToWork: HelpWriter = ({ data, can, industry, today }) => {
  if (!can.manageHr) return null;
  const rows = getReadiness(data, industry, today);
  const papers = rows.filter((row) => row.state === "papers").length;
  const blocked = rows.filter((row) => row.state === "stop");
  const first = blocked[0] ?? rows.find((row) => row.state === "review");
  let now =
    papers > 0
      ? `Everyone has a right-to-work check, but ${many(papers, "person is", "people are")} missing other papers.`
      : `All ${rows.length} people are cleared. Nothing to do today.`;
  if (blocked.length > 0) {
    now = `${first?.name} ${startsWhen(blocked[0].starts, today)}, but is not cleared. ${blocked[0].reasons.find((reason) => reason !== "Already working")}.`;
    if (blocked.length > 1)
      now += ` ${blocked.length - 1} more ${blocked.length === 2 ? "is" : "are"} in the same position.`;
  } else if (first) {
    now = `Nobody is stopped from working, but ${first.name}'s record has something missing.`;
  }
  return {
    title: "Who is allowed to start work?",
    what: `UK law expects a right-to-work check before people start. This page tracks that, plus contracts, training and cards, for staff and outside help such as ${sectorWords(industry).outsideHelp}.`,
    now,
    steps: [
      step(
        "summary",
        "The quick summary. People under Not cleared should not start yet. Cleared means nothing recorded is missing or out of date.",
      ),
      step(
        "row",
        first
          ? `The person who needs you most is always at the top. Here it is ${first.name}. Press Sort out to record the check.`
          : "Each person has a line here. Anyone who needs you moves to the top.",
      ),
      step(
        { button: "Download proof" },
        "If the Home Office ever asks, this puts everyone's checks into one Excel file.",
      ),
    ],
    question: "Which subcontractors are not cleared?",
    action: first ? { label: `Sort out ${first.name.split(" ")[0]}`, href: first.href } : null,
  };
};

const companyRecords: HelpWriter = ({ data, industry, today }) => {
  const next = data.company_records
    .filter((row) => row.expires_on)
    .sort((a, b) => text(a.expires_on).localeCompare(text(b.expires_on)))
    .at(0);
  const days = next?.expires_on ? daysBetween(today, next.expires_on) : 0;
  return {
    title: "Is your insurance still valid?",
    what: `The company's own papers, like ${sectorWords(industry).licences}. It reminds you 60 days before one runs out.`,
    now: next
      ? `${next.name} ${days < 0 ? "has run out" : `runs out ${inDays(days)}`}.`
      : "No renewal dates are recorded yet.",
    steps: [
      step({ card: "Suggested for" }, "Things businesses like yours usually need. Add the ones that apply to you."),
      step("row", "Each one with its renewal date, and how long is left."),
      step({ button: "Add record" }, "Add any licence, membership or insurance."),
    ],
  };
};

const rightToWork: HelpWriter = (s) => {
  const next = latestRightToWork(s.data)
    .filter((check) => check.expires_on && check.expires_on >= s.today)
    .sort((a, b) => text(a.expires_on).localeCompare(text(b.expires_on)))
    .at(0);
  return {
    title: "Is everyone allowed to work in the UK?",
    what: "The check you did for each employee, and the day their permission ends. Fines are large, so dates matter.",
    now: next
      ? `${personIn(s, next.employee_id)}'s permission ends on ${formatDate(next.expires_on)}.`
      : "No permission is about to end.",
    steps: [
      step("summary", "People whose date has passed, and who ends within 60 days."),
      step("row", "The most pressing people are first."),
      step(
        { button: "Record check" },
        "Write down the check you did and the date. Do it again before permission ends.",
      ),
    ],
    question: "Whose permission to work runs out soon?",
  };
};

const documents: HelpWriter = (s) => {
  const next = s.data.employee_documents
    .filter((row) => row.expires_on && row.expires_on >= s.today)
    .sort((a, b) => text(a.expires_on).localeCompare(text(b.expires_on)))
    .at(0);
  return {
    title: "Where is that contract?",
    what: `Keep every person's papers here, such as ${sectorWords(s.industry).papers}. Only HR and the CEO can open them.`,
    now: next
      ? `${personIn(s, next.employee_id)}'s ${next.title} runs out on ${formatDate(next.expires_on)}.`
      : `${many(s.data.employee_documents.length, "document is", "documents are")} stored.`,
    steps: [
      step("summary", "What runs out soon, and records without a file."),
      step("row", "Each paper, whose it is and when it ends."),
      step({ button: "Add document" }, "Choose the person, upload the file and add an end date to be reminded."),
    ],
  };
};

const policies: HelpWriter = ({ data, can }) => {
  const count = (status: string) => data.policies.filter((row) => row.status === status).length;
  return {
    title: "What are the company rules?",
    what: "Your policies, such as leave and behaviour, in one place. Staff always see the latest one.",
    now: `${many(count("published"), "policy is", "policies are")} published${can.manageHr && count("draft") > 0 ? `, and ${many(count("draft"), "draft")} to finish` : ""}.`,
    steps: [
      step(
        { card: data.policies[0]?.title ?? "" },
        "The full wording of each policy, and whether staff can see it yet.",
      ),
      ...(can.manageHr
        ? [step({ button: "New policy" }, "Write or paste one. It stays a draft until you publish it.")]
        : []),
      step({ card: "Official guidance" }, "Links to the official UK guides, to check yours against."),
    ],
  };
};

const reports: HelpWriter = (s) => ({
  title: "How is the company doing?",
  what: "Charts made from your records: people, hours, leave and more. Each one can be shown as a table.",
  now: `${many(staff(s).length, "person works", "people work")} here today.`,
  steps: [
    step("summary", "The main figures for the last 12 months."),
    step({ card: "Headcount" }, "Choose the period. Point at the chart to see the exact number."),
    step({ button: "Export" }, "Download it for Excel. The CEO can see who downloaded what."),
  ],
  question: "How many people are in each department?",
});

const invoices: HelpWriter = ({ data, industry }) => {
  const late = data.invoices.filter((row) => isOverdue(row));
  const open = data.invoices.filter((row) => row.status === "issued");
  const owed = (rows: typeof open) => formatMoney(rows.reduce((sum, row) => sum + invoiceBalance(row), 0));
  const words = sectorWords(industry);
  return {
    title: "Who owes you money?",
    what: `Charge ${words.customers} for ${words.charge}, and see who has paid. The sums and the VAT are done for you.`,
    now:
      late.length > 0
        ? `${many(late.length, "invoice is", "invoices are")} late, worth ${owed(late)}.`
        : `${owed(open)} is owed to you. Nothing is late.`,
    steps: [
      step("summary", "What you are owed, and how much of it is late."),
      step(
        { button: "New invoice" },
        "Choose a customer and type what it is for. You see the finished invoice as you type.",
      ),
      step({ button: "Design" }, "Pick one of four designs. It can take the colour from your own logo."),
      step(late[0] ? [{ record: late[0].id }, "row"] : "row", "Open one to send it, print it or record a payment."),
    ],
    question: "Who owes us money on invoices?",
    action: late[0] ? { label: `Open ${late[0].number}`, href: `${HR}/invoices/${late[0].id}` } : null,
  };
};

const proposals: HelpWriter = ({ data, industry }) => {
  const waiting = data.proposals.filter((row) => row.status === "sent");
  const won = data.proposals.filter((row) => row.status === "accepted" && row.invoiced_percent < 100);
  let now = "No proposals are waiting for an answer.";
  if (won[0]) now = `${won[0].buyer?.name ?? "A customer"} said yes to “${won[0].title}”. It is ready to invoice.`;
  else if (waiting[0]) now = `“${waiting[0].title}” is waiting for an answer.`;
  return {
    title: "Want to win more work?",
    what: `Send a smart offer, such as ${sectorWords(industry).offer}. They can say yes online, and a yes becomes an invoice.`,
    now,
    steps: [
      step("summary", "What is waiting for an answer, and how often people say yes."),
      step({ button: "New proposal" }, "Pick a template for your kind of work. Most of the writing is done for you."),
      step("row", "Open one to send it, or to turn a yes into an invoice."),
    ],
    action: won[0] ? { label: "Open it", href: `${HR}/proposals/${won[0].id}` } : null,
  };
};

const customers: HelpWriter = ({ data, can, industry }) => ({
  title: "Who do you work for?",
  what: `Type in ${sectorWords(industry).customers} once. Their details then fill in on every proposal and invoice.`,
  now: `${many(data.customers.length, "customer is", "customers are")} saved.`,
  steps: [
    step("summary", "How many you have, and who is waiting for a proposal."),
    step("row", can.finance ? "Each one, with what they owe you." : "Each one, with their proposals."),
    step({ button: "Add customer" }, "Type their name, address and email once. You never type them again."),
  ],
  question: can.finance ? "Who owes us money on invoices?" : undefined,
});

const agents: HelpWriter = ({ data, can }) => {
  const late = data.invoices.filter((row) => isOverdue(row)).length;
  const waiting = data.proposals.filter((row) => row.status === "sent").length;
  const facts = [
    ...(can.finance && late > 0 ? [many(late, "invoice is late", "invoices are late")] : []),
    ...(waiting > 0 ? [many(waiting, "proposal is waiting for an answer", "proposals are waiting for an answer")] : []),
  ];
  return {
    title: "Who does the chasing for you?",
    what: "AI agents look for jobs such as late invoices and quiet proposals, then write the email. You read it and press send.",
    now: facts.length > 0 ? `${facts.join(" and ")}.` : "Nobody needs chasing.",
    steps: [
      step("summary", "How many jobs are ready, and which ones cannot wait."),
      step(
        [{ card: "Invoice agent" }, { card: "Rent agent" }, { card: "Proposals agent" }, { card: "People agent" }],
        "Each agent shows what it found and the email it wrote. Change any word before you send it.",
      ),
      step({ card: "What the agents did" }, "A list of everything sent, so nobody is asked twice."),
    ],
  };
};

const aiSettings: HelpWriter = ({ can }) => ({
  title: "Is the AI safe to use here?",
  what: "You choose which AI company to use and what each role may ask. Private records are never sent to someone who cannot see them.",
  steps: [
    step({ card: "Your AI" }, "Paste a key from any AI company on the list. It is locked away and never shown again."),
    step({ card: "What each role can ask" }, "Take subjects away from a role, or limit the questions a day."),
    step({ card: "Built-in protection" }, "Rules that are always on and cannot be switched off."),
    ...(can.admin
      ? [step({ card: "Spreadsheet downloads" }, "Choose who may download lists. Every download is written down.")]
      : []),
  ],
});

const integrations: HelpWriter = ({ data }) => ({
  title: "Do you use Slack, Teams or Xero?",
  what: "Connect the apps you already have, so news and figures move by themselves. Each one takes three short steps.",
  now: `${many(data.integrations.length, "service is", "services are")} connected.`,
  steps: [
    step({ card: "Slack" }, "Get a message when someone asks for leave. Names are never included."),
    step({ card: "Google, Outlook & Apple calendars" }, "See shifts and leave in your own calendar."),
    step({ card: "Companies House" }, "Find a customer's address from their name."),
  ],
});

const settings: HelpWriter = ({ data, can }) => ({
  title: "Is your company set up right?",
  what: "Your company name, your kind of business and the types of leave you give.",
  now: `${many(data.leave_types.length, "type of leave is", "types of leave are")} set up.`,
  steps: [
    step({ card: "Company details" }, "Your legal name and company number. They fill in on invoices."),
    step({ card: "Leave types" }, "How many days people get, and whether they are paid."),
    ...(can.admin
      ? [step({ button: "Industry and size" }, "Change your kind of business and the whole app changes to suit.")]
      : []),
  ],
});

const organisation: HelpWriter = () => ({
  title: "What kind of business are you?",
  what: "Pick your industry and the menu, the forms and the examples change to suit you. You can switch at any time.",
  steps: [
    step({ card: "Basic details" }, "The name people see at the top."),
    step({ card: "Profile summary" }, "Check it, then save. Nothing you have added is lost."),
  ],
});

const plan: HelpWriter = ({ can }) =>
  can.admin
    ? {
        title: "What does it cost?",
        what: "One price for the whole company, with every tool included. Only owners and administrators see this page.",
        steps: [
          step({ card: "a month, up to" }, "Your price, and how long is left of the free trial."),
          step({ card: "AI answers this month" }, "How much of the shared AI allowance your company has used."),
          step({ card: "Keep your own copy" }, "Download every list in one Excel file and store it somewhere safe."),
        ],
      }
    : null;

const help: HelpWriter = () => ({
  title: "Need a hand?",
  what: "Write to the people who make this app. They reply by email.",
  steps: [
    step({ card: "Send us a message" }, "Choose what it is about, then write what you need."),
    step({ card: "Quicker answers" }, "Places that may answer you straight away."),
  ],
});

const access: HelpWriter = () => ({
  title: "Who can see what?",
  what: "Invite people and choose a role for each. The role decides what they can open, and the database checks it every time.",
  steps: [
    step(
      { card: "People with access" },
      "In this demo you can become any of these people, to see exactly what they see.",
    ),
    step({ card: "What each role can do" }, "Every role in plain words."),
  ],
});

const lettings: HelpWriter = ({ data, industry, today }) => {
  if (industry !== "lettings") return null;
  const late = rentAccounts(data.industry_records, today).filter((account) => account.owed > 0);
  return {
    title: "What is happening in the agency today?",
    what: "Rent, repairs, safety dates, viewings and empty homes on one page, so you can start the day here.",
    now: late[0]
      ? `${late[0].tenancy.title} ${late[0].tenancy.title.includes("&") ? "owe" : "owes"} ${formatMoney(late[0].owed)} in rent.`
      : "All rent is up to date.",
    steps: [
      step("summary", "Rent owed, money to pass to landlords, open repairs and safety dates."),
      step({ card: "Repairs" }, "Repairs that need you, most urgent first."),
      step({ card: "Safety dates" }, "Gas, electrics and more, before they run out."),
      step({ card: "Homes to let" }, "Empty homes, and how many people are looking for one like it."),
    ],
    question: "What needs attention in Repairs?",
    action: { label: "See who owes rent", href: `${HR}/lettings/rent` },
  };
};

const rent: HelpWriter = ({ data, industry }) => {
  if (industry !== "lettings") return null;
  const ready = managedMoney(data.industry_records).reduce((total, property) => total + property.toPay, 0);
  return {
    title: "Who has paid the rent?",
    what: "It follows every payment: rent in, your fee, bills, and what is left for the landlord.",
    now: `${formatMoney(ready)} is ready to pay to landlords.`,
    steps: [
      step("summary", "Rent still owed, and money you are holding for landlords."),
      step({ button: "Read a bank file" }, "Download a file from your bank. It matches payments to tenants for you."),
      step("row", "Who is behind and since when. Write a message to them in one press."),
    ],
    question: "What needs attention in Tenancies?",
  };
};

const safety: HelpWriter = ({ data, industry, today }) => {
  if (industry !== "lettings") return null;
  const cells = safetyProperties(data.industry_records).flatMap((property) =>
    safetyRow(property, data.industry_records, today).map((cell) => ({ ...cell, property })),
  );
  const bad = cells.find((cell) => cell.state === "late") ?? cells.find((cell) => cell.state === "missing");
  const label = SAFETY_COLUMNS.find((column) => column.id === bad?.id)?.label;
  return {
    title: "Is every home safe and legal?",
    what: "One line for each home and one column for each check, such as gas and electrics. Gaps are easy to see.",
    now: bad ? `${label} is ${bad.state} at ${bad.property.title}.` : "Every check is in date.",
    steps: [
      step("summary", "What is late, missing or due within 30 days."),
      step({ card: "All homes" }, "Press a date to open the home or book the job."),
      step({ button: "New planned job" }, "Add a check that repeats, and you are reminded each time."),
    ],
    question: "What needs attention in Planned work?",
  };
};

/** Pages by their address, without the part that is the same for all of them. */
export const COMPANY_PAGES: Record<string, HelpWriter> = {
  "": home,
  access,
  plan,
  help,
  "ai-agents": agents,
  "ai-settings": aiSettings,
  attendance,
  benefits,
  "cash-flow": cashFlow,
  "cleared-to-work": clearedToWork,
  "company-records": companyRecords,
  customers,
  documents,
  employees,
  "employer-check": employerCheck,
  expenses,
  integrations,
  invoices,
  leave,
  lettings,
  "lettings/rent": rent,
  "lettings/safety": safety,
  onboarding,
  "org-chart": orgChart,
  organisation,
  "pay-rates": payRates,
  "pay-review": payReview,
  payroll,
  performance,
  policies,
  proposals,
  recruitment,
  reports,
  rota,
  settings,
  shifts,
  "skills-map": skillsMap,
  surveys,
  "talent-grid": talentGrid,
  "visa-status": rightToWork,
  "workforce-plan": workforce,
};
