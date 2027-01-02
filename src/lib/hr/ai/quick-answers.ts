import { addDays, formatDate, formatMoney, formatMoneyWhole, startOfWeek, todayKey } from "../format";
import { invoiceBalance, isOverdue } from "../invoice";
import {
  approvedLeaveBetween,
  currentPayRate,
  fullName,
  isCurrentEmployee,
  latestRightToWork,
  leaveBalance,
  timesheetHours,
} from "../metrics";
import type { Permissions } from "../permissions";
import { PLANS, raisedPay, workforcePlan } from "../planning";
import { getReadiness } from "../readiness";
import { serviceDates } from "../six-months";
import type { HrData, Workspace } from "../types";
import { findIssues, managedModules, num, text, type WorkIssue, workUrl } from "../work";

export interface QuickLink {
  title: string;
  url: string;
  words: string[];
}

export interface QuickAnswer {
  text: string;
  lines: string[];
  links: { label: string; href: string }[];
}

interface Context {
  data: HrData;
  workspace: Workspace;
  can: Permissions;
  /** The pages in this person's menu. */
  pages: QuickLink[];
}

const HR = "/dashboard/hr";
const LIMIT = 8;
const COMMON_WORDS = new Set(
  "a an and any are at be by can do does for from has have how i in is it last me my need needs next of on or our show tell that the their them this to us we what when which who will with you your".split(
    " ",
  ),
);

const wordsIn = (question: string) =>
  (question.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => !COMMON_WORDS.has(word));

/** "contracts" and "contract" count as the same word. */
const stem = (word: string) => (word.length > 3 ? word.replace(/ies$/, "y").replace(/([^s])s$/, "$1") : word);

const listIssues = (issues: WorkIssue[], nameOf: (id: string) => string) =>
  issues
    .slice(0, LIMIT)
    .map(
      ({ record, title, detail }) =>
        `${record.title.trim()}${record.employee_id ? ` (${nameOf(record.employee_id)})` : ""}: ${title}. ${detail}`,
    );

/**
 * Answers common questions straight from the records, without an AI provider. Every figure is worked out by the
 * same code as the pages, so nothing is guessed. Returns the closest pages when it does not know.
 */
export function quickAnswer(question: string, { data, workspace, can, pages }: Context): QuickAnswer {
  const today = todayKey();
  const words = wordsIn(question).map(stem);
  const asks = (...terms: string[]) => terms.some((term) => words.includes(stem(term)));
  const current = data.employees.filter((person) => isCurrentEmployee(person));
  const nameOf = (id: string) => fullName(data.employees.find((person) => person.id === id));
  const modules = managedModules(workspace.organisation.industry, can);
  const issuesIn = (...ids: string[]) =>
    findIssues(
      data,
      modules.filter((module) => ids.includes(module.id)),
    );
  const answer = (body: string, lines: string[] = [], links: QuickAnswer["links"] = []): QuickAnswer => ({
    text: body,
    lines,
    links,
  });
  const fromIssues = (issues: WorkIssue[], found: string, none: string, label: string, href: string) =>
    answer(issues.length > 0 ? `${found}: ${issues.length}.` : none, listIssues(issues, nameOf), [{ label, href }]);

  const lower = question.toLowerCase();
  // The page helper asks about one kind of record by its name.
  const about = /^what needs attention in (.+?)\?*$/.exec(lower.trim())?.[1];
  const [subject] = about ? modules.filter((module) => module.title.toLowerCase() === about) : [];
  if (subject) {
    return fromIssues(
      findIssues(data, [subject], today),
      `Things to sort out in ${subject.title}`,
      `Nothing needs attention in ${subject.title}.`,
      `Open ${subject.title}`,
      workUrl(subject.id),
    );
  }
  // A name has to be in the question as a whole word, or "Ali" would be found inside "holiday".
  const named = current.find((person) =>
    [person.first_name, person.last_name].some((name) => words.includes(stem(name.toLowerCase()))),
  );

  if (
    asks("sack", "dismiss", "dismissal", "firing", "sacking") ||
    /\bfire (him|her|them|some|an employee)/.test(lower)
  ) {
    const dates = named && can.manageHr ? serviceDates(named.start_date) : null;
    return answer(
      "Do not decide on the spot. A fair reason and a fair process matter more than how long someone has worked for you.",
      [
        "Since 1 January 2027, employees can claim unfair dismissal after six months.",
        ...(dates && named
          ? [
              dates.rightFrom <= today
                ? `${fullName(named)} already has that right.`
                : `${fullName(named)} gets that right on ${formatDate(dates.rightFrom)}.`,
            ]
          : []),
        "Say what the problem is, give them a chance to reply and improve, and write each step down.",
        "Some dismissals are unfair from day one, such as for pregnancy or whistleblowing.",
        "Speak to Acas or a solicitor first. This is a guide, not legal advice.",
      ],
      [
        { label: "Acas: dismissals", href: "https://www.acas.org.uk/dismissals" },
        ...(can.manageHr ? [{ label: "Open employer check", href: `${HR}/employer-check` }] : []),
      ],
    );
  }
  if (can.manageHr && asks("cleared", "clearance", "subcontractor")) {
    const everyone = getReadiness(data, workspace.organisation.industry, today);
    const people = everyone.filter((row) => !["cleared", "papers"].includes(row.state));
    const papers = everyone.filter((row) => row.state === "papers").length;
    const rest = papers > 0 ? ` ${papers} more have a right-to-work check but are missing other papers.` : "";
    return answer(
      people.length > 0
        ? `${people.length} ${people.length === 1 ? "person needs" : "people need"} their right to work sorted out.${rest}`
        : `Everyone on record has a right-to-work check.${rest}`,
      people.slice(0, LIMIT).map((row) => `${row.name} (${row.type}): ${row.reasons.join(". ")}.`),
      [{ label: "Open cleared to work", href: `${HR}/cleared-to-work` }],
    );
  }
  if (asks("holiday", "leave", "allowance") && asks("left", "remaining", "many", "balance", "much", "allowance")) {
    const person = named ?? data.employees.find((row) => row.linked_user_id === workspace.user.id);
    const type = data.leave_types.find((row) => row.annual_allowance_days !== null);
    if (person && type) {
      const { allowance, used, pending, remaining } = leaveBalance(data, person.id, type.id);
      return answer(
        `${fullName(person)} has ${remaining} days of ${type.name.toLowerCase()} left in ${today.slice(0, 4)}.`,
        [`Allowance: ${allowance} days`, `Used or booked: ${used} days`, `Waiting for approval: ${pending} days`],
        [{ label: "Open leave", href: `${HR}/leave` }],
      );
    }
  }
  if (asks("off", "holiday", "leave", "away", "absent") && !asks("book", "request")) {
    const weekStart = startOfWeek(today);
    const nextWeek = /next week/i.test(question);
    const from = nextWeek ? addDays(weekStart, 7) : today;
    const to = nextWeek ? addDays(weekStart, 13) : addDays(today, 14);
    const away = approvedLeaveBetween(data, from, to);
    return answer(
      away.length > 0
        ? `${away.length} approved ${away.length === 1 ? "absence" : "absences"} from ${formatDate(from)} to ${formatDate(to)}.`
        : `Nobody has approved leave from ${formatDate(from)} to ${formatDate(to)}.`,
      away
        .slice(0, LIMIT)
        .map((row) => `${nameOf(row.employee_id)}: ${formatDate(row.starts_on)} to ${formatDate(row.ends_on)}`),
      [{ label: "Open leave", href: `${HR}/leave` }],
    );
  }
  if (!can.viewPay && asks("salary", "salaries", "wage", "pay", "raise", "earn") && !asks("payday", "day", "expense")) {
    return answer("Pay is private. Your login does not cover it, so the assistant is never given those records.", [
      "Owners, HR and payroll can ask about pay.",
      "Your own pay statements are on the Reward statements page.",
    ]);
  }
  const percentages = [...question.matchAll(/(\d+(?:\.\d+)?)\s?%/g)]
    .map((match) => Number(match[1]))
    .filter((value) => value <= 50);
  if (can.viewPay && percentages.length > 0) {
    const asked = question.toLowerCase();
    const department = current
      .map((person) => person.department)
      .find((name) => name && asked.includes(name.toLowerCase()));
    const salaries = current
      .filter((person) => !department || person.department === department)
      .map((person) => num(currentPayRate(data, person.id)?.annual_salary))
      .filter((salary) => salary > 0);
    const extraFor = (percent: number) =>
      salaries.reduce((sum, salary) => sum + raisedPay(salary, percent, false) - salary, 0);
    return answer(
      `Extra yearly cost for ${salaries.length} salaried ${salaries.length === 1 ? "person" : "people"}${department ? ` in ${department}` : ""}, before employer costs. Hourly staff are not included.`,
      percentages.map((percent) => `${percent}% rise: ${formatMoneyWhole(extraFor(percent))}`),
      can.payroll ? [{ label: "Open pay review", href: `${HR}/pay-review` }] : [],
    );
  }
  if (
    can.payroll &&
    asks("payday", "payroll", "pay") &&
    asks("fix", "day", "check", "rate", "missing", "problem", "recorded")
  ) {
    const noRate = current.filter((person) => !currentPayRate(data, person.id));
    const hours = data.timesheets.filter((row) => row.status === "submitted").length;
    const claims = data.expenses.filter((row) => row.status === "approved").length;
    return answer(
      "Here is what to check before pay day.",
      [
        noRate.length > 0 ? `No pay rate: ${noRate.map(fullName).join(", ")}` : "Everyone has a pay rate",
        `${hours} timesheets waiting for approval`,
        `${claims} approved expenses to pay back`,
      ],
      [{ label: "Open pay runs", href: `${HR}/payroll` }],
    );
  }
  if (can.reviewTimesheets && asks("hour", "overtime", "timesheet")) {
    const since = addDays(today, -28);
    const waiting = data.timesheets.filter((row) => row.status === "submitted").length;
    const totals = current
      .map((person) => ({
        name: fullName(person),
        hours: data.timesheets
          .filter((row) => row.employee_id === person.id && row.work_date >= since)
          .reduce((sum, row) => sum + timesheetHours(row), 0),
      }))
      .filter((row) => row.hours > 0)
      .sort((a, b) => b.hours - a.hours);
    return answer(
      `Most hours in the last four weeks. ${waiting} timesheets are waiting for approval.`,
      totals.slice(0, 5).map((row) => `${row.name}: ${row.hours.toFixed(1)} hours`),
      [{ label: "Open hours", href: `${HR}/attendance` }],
    );
  }
  if (can.review && asks("training", "certificate", "course", "refresher", "expire") && !asks("write")) {
    return fromIssues(
      issuesIn("training", "skills"),
      "Training and certificates to sort out",
      "No training or certificates need attention.",
      "Open training",
      `${HR}/work/training`,
    );
  }
  if (can.review && asks("skill")) {
    const holders = new Map<string, string[]>();
    for (const row of data.people_records.filter(
      (record) => record.module === "skills" && num(record.data.level) >= 3 && record.employee_id,
    )) {
      const key = row.title.trim();
      holders.set(key, [...(holders.get(key) ?? []), nameOf(row.employee_id ?? "")]);
    }
    const single = [...holders].filter(([, names]) => new Set(names).size === 1);
    return answer(
      single.length > 0
        ? "Only one person can do each of these alone."
        : "Every recorded skill has at least two people.",
      single.slice(0, LIMIT).map(([skill, names]) => `${skill}: ${names[0]}`),
      [{ label: "Open skills map", href: `${HR}/skills-map` }],
    );
  }
  if (can.review && asks("swap", "cover")) {
    return fromIssues(
      issuesIn("shift_offers", "cover_requests"),
      "Shifts that need cover",
      "No shifts need cover.",
      "Open shift swaps",
      `${HR}/work/shift_offers`,
    );
  }
  if (can.manageHr && asks("interview", "candidate", "hiring", "opening", "vacancy") && !asks("write")) {
    return fromIssues(
      issuesIn("job_openings", "interviews"),
      "Hiring to sort out",
      "No hiring tasks need attention.",
      "Open interviews",
      `${HR}/work/interviews`,
    );
  }
  if (can.review && asks("review", "checkin", "check") && !asks("write", "employer")) {
    return fromIssues(
      issuesIn("reviews", "check_ins"),
      "Reviews and check-ins to sort out",
      "No reviews or check-ins are due.",
      "Open reviews",
      `${HR}/work/reviews`,
    );
  }
  if (can.finance && asks("invoice", "remind", "reminder", "chase", "owe", "owes")) {
    const customer = data.invoices.filter((row) => isOverdue(row));
    const drafts = data.invoices.filter((row) => row.status === "draft").length;
    return answer(
      customer.length > 0
        ? `${customer.length} ${customer.length === 1 ? "invoice is" : "invoices are"} overdue. The invoice agent has the reminders ready.`
        : "No invoices are overdue.",
      [
        ...customer
          .slice(0, LIMIT)
          .map((row) => `${row.number}, ${row.buyer?.name ?? ""}: ${formatMoney(invoiceBalance(row))}`),
        ...(drafts > 0 ? [`${drafts} ${drafts === 1 ? "draft needs" : "drafts need"} finishing.`] : []),
      ],
      [
        { label: "Open AI agents", href: `${HR}/ai-agents` },
        { label: "Open invoices", href: `${HR}/invoices` },
      ],
    );
  }
  if (can.finance && asks("bill", "supplier", "duplicate")) {
    return fromIssues(
      issuesIn("bills", "suppliers"),
      "Bills and suppliers to check",
      "No bills or suppliers need attention.",
      "Open bills",
      `${HR}/work/bills`,
    );
  }
  if (can.finance && asks("contract", "notice", "renew")) {
    return fromIssues(
      issuesIn("contracts"),
      "Contracts to look at",
      "No contracts need attention in the next 30 days.",
      "Open contracts",
      `${HR}/work/contracts`,
    );
  }
  if (can.finance && asks("budget", "purchase")) {
    return fromIssues(
      issuesIn("budgets", "purchase_requests"),
      "Budgets and purchases to check",
      "Every budget is on track.",
      "Open budgets",
      `${HR}/work/budgets`,
    );
  }
  if (
    can.manageHr &&
    can.viewPay &&
    asks("plan", "planned", "headcount", "workforce") &&
    asks("plan", "cost", "compare")
  ) {
    return answer(
      "Salary cost over the next 12 months, with 20% added for employer costs. Hourly staff are not included.",
      PLANS.map(({ value, label }) => {
        const months = workforcePlan(data, value, 20, today);
        return `${label}: ${formatMoneyWhole(months.reduce((sum, month) => sum + month.cost, 0))}, ending with ${months[11].people} people`;
      }),
      [{ label: "Open workforce plan", href: `${HR}/workforce-plan` }],
    );
  }
  if (can.manageHr && asks("visa", "right", "permission") && asks("work", "visa", "permission")) {
    const soon = latestRightToWork(data).filter((row) => row.expires_on && row.expires_on <= addDays(today, 60));
    return answer(
      soon.length > 0
        ? "Permission to work runs out within 60 days for these people."
        : "Nobody's recorded permission to work runs out in the next 60 days.",
      soon.map((row) => `${nameOf(row.employee_id)}: ${formatDate(row.expires_on)}`),
      [{ label: "Open right to work", href: `${HR}/visa-status` }],
    );
  }
  if (asks("attention", "overdue", "urgent", "today", "late", "todo")) {
    const issues = findIssues(data, modules);
    const pending = can.review ? data.leave_requests.filter((row) => row.status === "pending").length : 0;
    return answer(
      issues.length + pending > 0
        ? `${issues.length} records need attention${pending > 0 ? `, and ${pending} leave ${pending === 1 ? "request is" : "requests are"} waiting` : ""}. The most urgent are first.`
        : "Nothing needs attention right now.",
      listIssues(issues, nameOf),
      [{ label: "Open home", href: HR }],
    );
  }
  if (
    asks("employee", "people", "staff", "headcount", "team") &&
    asks("many", "headcount", "number", "department", "count", "employee", "staff")
  ) {
    const departments = [...new Set(current.map((person) => person.department ?? "No department"))];
    return answer(
      `You can see ${current.length} current ${current.length === 1 ? "person" : "people"}.`,
      departments.map(
        (name) => `${name}: ${current.filter((person) => (person.department ?? "No department") === name).length}`,
      ),
      [{ label: "Open employees", href: `${HR}/employees` }],
    );
  }

  // Published help articles are written for exactly these questions.
  const score = (candidates: string[]) => new Set(candidates.map(stem).filter((word) => words.includes(word))).size;
  const [article] = data.people_records
    .filter((row) => row.module === "articles" && row.status === "published")
    .map((row) => ({ row, points: score(wordsIn(row.title)) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points);
  const matches = pages
    .map((page) => ({ page, points: score(wordsIn(`${page.title} ${page.words.join(" ")}`)) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 3)
    .map(({ page }) => ({ label: page.title, href: page.url }));
  if (article) return answer(text(article.row.data.body), [], matches);
  if (matches.length > 0)
    return answer("I cannot write a full answer without AI switched on, but these pages should help.", [], matches);
  return answer(
    "I cannot answer that without AI switched on. Try asking who is off, what is overdue, or which bills are due.",
  );
}
