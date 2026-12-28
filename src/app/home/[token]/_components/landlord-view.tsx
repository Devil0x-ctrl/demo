"use client";

import { useState } from "react";

import { PrintButton } from "@/components/invoice/print-button";
import { LettingsStatement } from "@/components/lettings-statement";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatDate, formatMoney } from "@/lib/hr/format";
import { statement } from "@/lib/hr/lettings/money";
import type { LandlordPortal, PortalRepair } from "@/lib/hr/lettings/portal";
import { recentMonths } from "@/lib/hr/metrics";
import type { WorkRecord } from "@/lib/hr/types";

import { Problem, RunButton, useRun } from "./act-button";
import { Section } from "./portal-parts";
import { RepairCard } from "./repair-card";

const monthName = (first: string) => formatDate(first, { month: "long", year: "numeric" });

function Approve({ repair }: Readonly<{ repair: PortalRepair }>) {
  const { run, isBusy, error } = useRun();
  const amount = Number(repair.quote);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-3xl font-semibold tracking-tight">{formatMoney(amount)}</p>
      <p>This is the price to fix it. Shall we go ahead?</p>
      <div className="flex flex-wrap gap-3">
        <RunButton isBusy={isBusy} onClick={() => void run("approve", repair.id, { yes: true, amount })}>
          Approve
        </RunButton>
        <RunButton
          isBusy={isBusy}
          variant="outline"
          onClick={() => void run("approve", repair.id, { yes: false, amount })}
        >
          Do not approve
        </RunButton>
      </div>
      <Problem text={error} />
    </div>
  );
}

function Statements({ portal }: Readonly<{ portal: LandlordPortal }>) {
  const months = recentMonths(24).reverse();
  const [month, setMonth] = useState(
    () =>
      months.find(({ first, last }) => portal.money.some((row) => row.date >= first && row.date <= last)) ?? months[0],
  );
  const records: WorkRecord[] = portal.money.map((row) => ({
    id: row.id,
    module: "client_money",
    title: row.title,
    status: "recorded",
    parent_id: row.property_id,
    data: { kind: row.kind, date: row.date, amount: row.amount, fee_vat: row.fee_vat ?? null },
  }));
  const homes = portal.properties
    .map(({ id, title }) => ({
      title,
      result: statement(
        { id, module: "properties", title, status: "let", parent_id: null, data: {} },
        records,
        month.first,
        month.last,
      ),
    }))
    .filter(({ result }) => result.lines.length > 0 || result.opening !== 0);
  const document = (
    <LettingsStatement
      business={portal.business}
      landlord={portal.name ?? ""}
      from={month.first}
      to={month.last}
      homes={homes}
    />
  );
  return (
    <Section title="Statements">
      <div className="flex flex-wrap items-center gap-3">
        <NativeSelect
          aria-label="Month"
          value={month.first}
          onChange={(event) => setMonth(months.find(({ first }) => first === event.target.value) ?? months[0])}
        >
          {months.map(({ first }) => (
            <NativeSelectOption key={first} value={first}>
              {monthName(first)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {homes.length > 0 && <PrintButton fileName={`Statement ${monthName(month.first)}`}>{document}</PrintButton>}
      </div>
      {homes.length > 0 ? (
        <div className="rounded-lg border">{document}</div>
      ) : (
        <p className="text-muted-foreground">Nothing was recorded in {monthName(month.first)}.</p>
      )}
    </Section>
  );
}

export function LandlordView({ portal }: Readonly<{ portal: LandlordPortal }>) {
  const homeOf = (repair: PortalRepair) => portal.properties.find((home) => home.id === repair.property_id)?.title;
  const waiting = portal.repairs.filter((repair) => repair.needs_answer && repair.status !== "completed");
  const others = portal.repairs.filter((repair) => !waiting.includes(repair) && repair.status !== "completed");
  const checked = (value: unknown) => (value ? formatDate(String(value)) : "Not recorded");

  return (
    <>
      {waiting.length > 0 && (
        <Section
          title={waiting.length === 1 ? "One repair needs your answer" : `${waiting.length} repairs need your answer`}
        >
          {waiting.map((repair) => (
            <RepairCard key={repair.id} repair={repair} reader="landlord" detail={homeOf(repair)}>
              <Approve repair={repair} />
            </RepairCard>
          ))}
        </Section>
      )}
      <Section title="Your properties">
        {portal.properties.length === 0 && <p>No properties are linked to you yet.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {portal.properties.map((home) => (
            <Card key={home.id}>
              <CardHeader>
                <CardTitle className="break-words">{home.title}</CardTitle>
                {(home.tenant || Number(home.monthly_rent) > 0) && (
                  <CardDescription>{home.tenant ? `Let to ${home.tenant}` : "No tenant at the moment"}</CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {Number(home.monthly_rent) > 0 && (
                    <>
                      <dt className="text-muted-foreground">Rent each month</dt>
                      <dd className="text-right">{formatMoney(Number(home.monthly_rent))}</dd>
                    </>
                  )}
                  {home.gas_checked && (
                    <>
                      <dt className="text-muted-foreground">Gas checked</dt>
                      <dd className="text-right">{checked(home.gas_checked)}</dd>
                    </>
                  )}
                  <dt className="text-muted-foreground">Electrics checked</dt>
                  <dd className="text-right">{checked(home.electrical_checked)}</dd>
                  <dt className="text-muted-foreground">Energy certificate</dt>
                  <dd className="text-right">{checked(home.epc_date)}</dd>
                </dl>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>
      {others.length > 0 && (
        <Section title="Repairs under way">
          {others.map((repair) => (
            <RepairCard key={repair.id} repair={repair} reader="landlord" detail={homeOf(repair)}>
              {repair.landlord_approved && repair.quote && (
                <Badge variant="secondary">
                  You agreed {formatMoney(Number(repair.approved_quote ?? repair.quote))}
                </Badge>
              )}
            </RepairCard>
          ))}
        </Section>
      )}
      <Statements portal={portal} />
    </>
  );
}
