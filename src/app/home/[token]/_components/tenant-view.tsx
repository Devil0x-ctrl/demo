"use client";

import { useState } from "react";

import { Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, formatMoney } from "@/lib/hr/format";
import type { PortalRepair, TenantPortal } from "@/lib/hr/lettings/portal";

import { Problem, RunButton, useRun } from "./act-button";
import { Facts, Section } from "./portal-parts";
import { RepairCard } from "./repair-card";
import { ReportForm } from "./report-form";

const VISITS: Record<string, string> = { check_in: "Check-in", routine: "Routine visit", check_out: "Check-out" };

function ConfirmFixed({ repair }: Readonly<{ repair: PortalRepair }>) {
  const { run, isBusy, error } = useRun();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-medium">Is it fixed?</p>
      <div className="flex flex-wrap gap-3">
        <RunButton isBusy={isBusy} onClick={() => void run("confirm", repair.id, { yes: true })}>
          Yes, it is fixed
        </RunButton>
        <RunButton isBusy={isBusy} variant="outline" onClick={() => void run("confirm", repair.id, { yes: false })}>
          Not yet
        </RunButton>
      </div>
      <Problem text={error} />
    </div>
  );
}

export function TenantView({ portal }: Readonly<{ portal: TenantPortal }>) {
  const [isReporting, setIsReporting] = useState(false);
  const open = portal.repairs.filter((repair) => repair.status !== "completed");
  const closed = portal.repairs.filter((repair) => repair.status === "completed");

  return (
    <>
      {portal.is_open &&
        (isReporting ? (
          <Card>
            <CardContent>
              <ReportForm phone={portal.business.phone} onClose={() => setIsReporting(false)} />
            </CardContent>
          </Card>
        ) : (
          <Button className="h-14 self-start px-6 text-lg" onClick={() => setIsReporting(true)}>
            <Wrench data-icon="inline-start" />
            Report a problem
          </Button>
        ))}
      {!portal.is_open && <p>This tenancy has ended, so new repairs cannot be reported here.</p>}
      {open.length > 0 && (
        <Section title="Your repairs">
          {open.map((repair) => (
            <RepairCard key={repair.id} repair={repair} reader="tenant">
              {repair.status === "done" && <ConfirmFixed repair={repair} />}
            </RepairCard>
          ))}
        </Section>
      )}
      {portal.visits.length > 0 && (
        <Section title="Visits booked">
          <Facts
            rows={portal.visits.map((visit) => [
              VISITS[visit.kind] ?? "Visit",
              `${formatDate(visit.date, { weekday: "long", day: "numeric", month: "long" })}${visit.time ? ` at ${visit.time}` : ""}`,
            ])}
          />
        </Section>
      )}
      <Section title="Your rent">
        <Facts
          rows={[
            ["Rent each month", portal.rent ? formatMoney(Number(portal.rent)) : "Ask us"],
            ...portal.payments.map((payment): [string, string] => [
              `Received ${formatDate(payment.date)}`,
              formatMoney(payment.amount),
            ]),
          ]}
        />
      </Section>
      <Section title="Safety checks">
        <Facts
          rows={[
            ...(portal.gas_checked
              ? [["Gas checked", formatDate(String(portal.gas_checked))] as [string, string]]
              : []),
            [
              "Electrics checked",
              portal.electrical_checked ? formatDate(String(portal.electrical_checked)) : "Ask us for a copy",
            ],
            ["Energy rating", portal.epc_rating ? String(portal.epc_rating).toUpperCase() : "Ask us"],
          ]}
        />
      </Section>
      {closed.length > 0 && (
        <Section title="Fixed">
          <Facts
            rows={closed.map((repair) => [repair.title, `Reported ${formatDate(String(repair.reported_on ?? ""))}`])}
          />
        </Section>
      )}
    </>
  );
}
