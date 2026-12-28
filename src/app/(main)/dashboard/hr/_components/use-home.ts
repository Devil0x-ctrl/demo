"use client";

import { getServiceReviews } from "@/lib/hr/employer-check";
import { addDays, startOfWeek, toDateKey, todayKey } from "@/lib/hr/format";
import { isOverdue } from "@/lib/hr/invoice";
import { currentPayRate, getAttentionItems, isCurrentEmployee, timesheetHours } from "@/lib/hr/metrics";
import type { HrData } from "@/lib/hr/types";
import { findIssues, managedModules, workUrl } from "@/lib/hr/work";

import { useHr } from "./hr-provider";
import { usePeople } from "./use-people";

export function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(),
  );
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

/**
 * The figures and reminders both home pages show.
 * Pass the records that are still to be listed when some are already shown another way.
 */
export function useHome(listed?: HrData) {
  const { workspace, data, can } = useHr();
  const { nameOf } = usePeople();
  const today = todayKey();
  const week = startOfWeek(today);
  const current = data.employees.filter((person) => isCurrentEmployee(person));
  const attention = can.review
    ? getAttentionItems(listed ?? data).filter((item) => can.manageHr || !item.id.startsWith("rtw"))
    : [];
  const reviewsDue = can.manageHr ? getServiceReviews(data).filter(({ daysLeft }) => daysLeft <= 30).length : 0;
  if (reviewsDue > 0) {
    attention.unshift({
      id: "six-month-reviews",
      title: `${reviewsDue} six-month ${reviewsDue === 1 ? "review" : "reviews"} due`,
      detail: "UK employer check",
      href: "/dashboard/hr/employer-check",
      urgent: true,
    });
  }
  const lateInvoices = can.finance ? data.invoices.filter((invoice) => isOverdue(invoice)).length : 0;
  if (lateInvoices > 0) {
    attention.push({
      id: "late-invoices",
      title: `${lateInvoices} ${lateInvoices === 1 ? "invoice" : "invoices"} overdue`,
      detail: "Invoices",
      href: "/dashboard/hr/invoices",
      urgent: false,
    });
  }
  const renewals = can.manageHr
    ? data.company_records.filter((record) => record.expires_on && record.expires_on <= addDays(today, 30)).length
    : 0;
  if (renewals > 0) {
    attention.push({
      id: "renewals",
      title: `${renewals} ${renewals === 1 ? "renewal" : "renewals"} due`,
      detail: "Licences & insurance",
      href: "/dashboard/hr/company-records",
      urgent: true,
    });
  }
  if (can.viewWork) {
    const issues = findIssues(data, managedModules(workspace.organisation.industry, can));
    attention.push(
      ...issues.slice(0, 8).map((issue) => ({
        id: `work-${issue.record.id}-${issue.title}`,
        title: issue.title,
        detail: `${issue.module.title} · ${issue.record.title}${issue.record.employee_id ? ` · ${nameOf(issue.record.employee_id)}` : ""}`,
        href: workUrl(issue.module.id, issue.record.id),
        urgent: issue.level === "urgent",
      })),
    );
    const readyToInvoice = data.proposals.filter((row) => row.status === "accepted" && row.invoiced_percent === 0);
    if (can.finance && readyToInvoice.length > 0) {
      attention.push({
        id: "accepted-proposals",
        title: `${readyToInvoice.length} accepted ${readyToInvoice.length === 1 ? "proposal" : "proposals"} to invoice`,
        detail: "Proposals",
        href: "/dashboard/hr/proposals",
        urgent: false,
      });
    }
    attention.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  }
  const openSurveys = data.surveys.filter(
    (survey) =>
      survey.status === "open" &&
      survey.closes_on >= today &&
      !data.survey_participation.some((row) => row.survey_id === survey.id),
  );
  attention.push(
    ...openSurveys.map((survey) => ({
      id: `survey-${survey.id}`,
      title: survey.title,
      detail: "Survey to answer, without your name",
      href: "/dashboard/hr/surveys",
      urgent: false,
    })),
  );
  const todayShifts = data.shifts
    .filter((shift) => shift.status === "published" && toDateKey(new Date(shift.starts_at)) === today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const hours = data.timesheets
    .filter((row) => row.work_date >= week)
    .reduce((sum, row) => sum + timesheetHours(row), 0);
  const salaries = current.reduce(
    (sum, person) => sum + Number(currentPayRate(data, person.id)?.annual_salary ?? 0),
    0,
  );

  return { today, current, attention, todayShifts, hours, salaries };
}
