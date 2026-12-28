"use client";

import type { ReactNode } from "react";

import Link from "next/link";

import { cn } from "cn";
import { ArrowRight, House, Landmark, ShieldAlert, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { addDays, daysBetween, formatDate, formatMoney, formatMoneyWhole, todayKey } from "@/lib/hr/format";
import { applicantsFor } from "@/lib/hr/lettings/match";
import { managedMoney, rentAccounts } from "@/lib/hr/lettings/money";
import { moveInSteps } from "@/lib/hr/lettings/move-in";
import { SAFETY_COLUMNS, safetyProperties, safetyRow } from "@/lib/hr/lettings/safety";
import type { WorkRecord } from "@/lib/hr/types";
import { needsLandlord, num, text, workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { PageHeader, StatGrid } from "../../_components/page-kit";
import { LettingsGate } from "./lettings-gate";

interface Row {
  id: string;
  title: string;
  detail: string;
  href: string;
  tag?: string;
  isUrgent?: boolean;
}

const SHOWN = 6;

function List({
  title,
  description,
  rows,
  empty,
  all,
}: Readonly<{ title: string; description: string; rows: Row[]; empty: string; all: { label: string; href: string } }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Link className={cn(buttonVariants({ size: "sm", variant: "ghost" }))} href={all.href}>
            {rows.length > SHOWN ? `See all ${rows.length}` : all.label}
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">{empty}</p>
        ) : (
          <ItemGroup>
            {rows.slice(0, SHOWN).map((row) => (
              <Item key={row.id} size="sm" variant="outline" render={<Link href={row.href} />}>
                <ItemContent>
                  <ItemTitle>{row.title}</ItemTitle>
                  <ItemDescription>{row.detail}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  {row.tag && <Badge variant={row.isUrgent ? "destructive" : "outline"}>{row.tag}</Badge>}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  );
}

function LettingsToday(): ReactNode {
  const { data } = useHr();
  const today = todayKey();
  const week = addDays(today, 7);
  const records: WorkRecord[] = data.industry_records;
  const of = (module: string) => records.filter((row) => row.module === module);
  const nameOf = (id: string | null) => records.find((row) => row.id === id)?.title ?? "No property";

  const accounts = rentAccounts(records, today);
  const late = accounts.filter((account) => account.owed > 0);
  const owed = late.reduce((total, account) => total + account.owed, 0);
  const toPay = managedMoney(records).reduce((total, row) => total + row.toPay, 0);
  const homes = safetyProperties(records);
  const safety = homes.flatMap((home) =>
    safetyRow(home, records, today)
      .filter((cell) => ["late", "missing", "soon"].includes(cell.state))
      .map((cell) => ({ home, cell })),
  );
  const urgentSafety = safety.filter(({ cell }) => cell.state !== "soon");
  const openRepairs = of("repairs").filter((row) => row.status !== "completed");
  const overdueRepairs = openRepairs.filter((row) => text(row.data.fix_by) < today);
  const lets = homes.filter((row) => row.data.kind !== "block");
  const empty = lets.filter((row) => row.status !== "let").length;

  const repairNeeds = (row: WorkRecord) => {
    const home = records.find((other) => other.id === row.parent_id);
    if (row.status === "reported") return "Choose a tradesperson";
    if (needsLandlord(row.data, num(home?.data.spend_limit))) return "Landlord to agree the price";
    if (row.status === "done") return "Check it is fixed";
    if (row.status === "quoted") return "Tell them to go ahead";
    return row.data.visit_on ? `Visit on ${formatDate(text(row.data.visit_on))}` : "Waiting for a visit date";
  };
  const rank = { emergency: 0, urgent: 1, routine: 2 } as Record<string, number>;
  const diary = [
    ...of("viewings")
      .filter((row) => row.status === "booked")
      .map((row) => ({ row, what: "Viewing" })),
    ...of("inspections")
      .filter((row) => row.status === "booked")
      .map((row) => ({ row, what: "Inspection" })),
    ...of("landlord_leads")
      .filter((row) => row.status === "booked" && row.data.valuation_date)
      .map((row) => ({
        row: { ...row, data: { ...row.data, date: row.data.valuation_date, time: row.data.valuation_time ?? null } },
        what: "Valuation",
      })),
  ]
    .filter(({ row }) => text(row.data.date) >= today && text(row.data.date) <= week)
    .sort((a, b) =>
      `${a.row.data.date}${a.row.data.time ?? ""}`.localeCompare(`${b.row.data.date}${b.row.data.time ?? ""}`),
    );
  const pipeline = [
    ...of("offers")
      .filter((row) => ["made", "agreed"].includes(row.status))
      .map((row) => ({
        id: row.id,
        title: row.title,
        detail: `${formatMoney(num(row.data.rent))} a month for ${nameOf(row.parent_id)}`,
        href: workUrl("offers", row.id),
        tag: row.status === "agreed" ? "Start the tenancy" : "With the landlord",
      })),
    ...of("tenancies")
      .filter((row) => ["referencing", "signing"].includes(row.status))
      .map((row) => {
        const steps = moveInSteps(row, records);
        return {
          id: row.id,
          title: row.title,
          detail: `Moving into ${nameOf(row.parent_id)} on ${formatDate(text(row.data.start_date))}. Next: ${steps.find((step) => !step.done)?.title.toLowerCase() ?? "all done"}`,
          href: workUrl("tenancies", row.id),
          tag: `${steps.filter((step) => step.done).length} of ${steps.length}`,
        };
      }),
  ];
  const available = of("properties")
    .filter((row) => row.data.listing === "rent" && ["preparing", "available"].includes(row.status))
    .map((row) => ({ row, count: applicantsFor(row, records).length }));
  const column = (id: string) => SAFETY_COLUMNS.find((item) => item.id === id)?.label ?? id;

  return (
    <>
      <PageHeader
        section="Lettings"
        title="Lettings today"
        description="Rent, repairs, safety and move-ins in one place, worked out from your records."
      />
      <StatGrid
        stats={[
          {
            label: "Rent owed",
            value: formatMoneyWhole(owed),
            note:
              late.length === 0
                ? "Everyone is up to date"
                : `From ${late.length} ${late.length === 1 ? "tenancy" : "tenancies"}`,
            icon: Landmark,
          },
          {
            label: "Ready to pay landlords",
            value: formatMoneyWhole(toPay),
            note: "After your fees and bills",
            icon: Landmark,
          },
          {
            label: "Open repairs",
            value: openRepairs.length,
            note: overdueRepairs.length > 0 ? `${overdueRepairs.length} past the fix-by date` : "None are late",
            icon: Wrench,
          },
          {
            label: "Safety dates to sort",
            value: urgentSafety.length,
            note: `${safety.length - urgentSafety.length} more due within 30 days`,
            icon: ShieldAlert,
          },
        ]}
      />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <List
          title="Repairs"
          description="Emergencies first, with the next step"
          empty="No open repairs."
          all={{ label: "Open repairs", href: workUrl("repairs") }}
          rows={[...openRepairs]
            .sort(
              (a, b) =>
                (rank[text(a.data.priority)] ?? 3) - (rank[text(b.data.priority)] ?? 3) ||
                text(a.data.fix_by).localeCompare(text(b.data.fix_by)),
            )
            .map((row) => ({
              id: row.id,
              title: row.title,
              detail: `${nameOf(row.parent_id)}. ${repairNeeds(row)}`,
              href: workUrl("repairs", row.id),
              tag: text(row.data.fix_by) < today ? "Late" : row.data.priority === "emergency" ? "Emergency" : undefined,
              isUrgent: true,
            }))}
        />
        <List
          title="Rent owed"
          description="Most owed first"
          empty="No rent is owed."
          all={{ label: "Open rent", href: "/dashboard/hr/lettings/rent" }}
          rows={late.map((account) => ({
            id: account.tenancy.id,
            title: account.tenancy.title,
            detail: `${formatMoney(account.owed)} since ${formatDate(account.since)}. ${account.property?.title ?? ""}`,
            href: workUrl("tenancies", account.tenancy.id),
            tag: `${account.daysLate} ${account.daysLate === 1 ? "day" : "days"}`,
            isUrgent: account.daysLate >= 14,
          }))}
        />
        <List
          title="Moving in"
          description="Offers and tenancies on their way"
          empty="Nobody is moving in at the moment."
          all={{ label: "Open tenancies", href: workUrl("tenancies") }}
          rows={pipeline}
        />
        <List
          title="Safety dates"
          description="Late, missing and due within 30 days"
          empty="Every safety date is in order."
          all={{ label: "Open the grid", href: "/dashboard/hr/lettings/safety" }}
          rows={[...safety]
            .sort((a, b) => (a.cell.due ?? "").localeCompare(b.cell.due ?? ""))
            .map(({ home, cell }) => ({
              id: `${home.id}${cell.id}`,
              title: `${column(cell.id)}: ${home.title}`,
              detail:
                cell.state === "missing"
                  ? "No date recorded"
                  : cell.state === "late"
                    ? `Was due on ${formatDate(cell.due)}`
                    : `Due on ${formatDate(cell.due)}, in ${daysBetween(today, cell.due ?? today)} days`,
              href: cell.job ? workUrl("planned_work", cell.job.id) : workUrl("properties", home.id),
              tag: cell.state === "late" ? "Late" : cell.state === "missing" ? "Missing" : undefined,
              isUrgent: true,
            }))}
        />
        <List
          title="Next seven days"
          description="Viewings, inspections and valuations"
          empty="Nothing is booked this week."
          all={{ label: "Open viewings", href: workUrl("viewings") }}
          rows={diary.map(({ row, what }) => ({
            id: row.id,
            title: `${what}: ${row.title}`,
            detail: `${formatDate(text(row.data.date), { weekday: "long", day: "numeric", month: "long" })}${row.data.time ? ` at ${row.data.time}` : ""}${row.parent_id ? `, ${nameOf(row.parent_id)}` : ""}`,
            href: workUrl(row.module, row.id),
          }))}
        />
        <List
          title="Homes to let"
          description={`${lets.length - empty} of ${lets.length} homes are let`}
          empty="No homes are on the market."
          all={{ label: "Open properties", href: workUrl("properties") }}
          rows={available.map(({ row, count }) => ({
            id: row.id,
            title: row.title,
            detail: `${formatMoney(num(row.data.monthly_rent))} a month`,
            href: workUrl("properties", row.id),
            tag: count === 1 ? "1 applicant fits" : `${count} applicants fit`,
          }))}
        />
      </div>
    </>
  );
}

export function LettingsHome() {
  return (
    <LettingsGate>
      <LettingsToday />
    </LettingsGate>
  );
}
