"use client";

import { useState } from "react";

import { Download } from "lucide-react";

import { PrintButton } from "@/components/invoice/print-button";
import { LettingsStatement } from "@/components/lettings-statement";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatDate } from "@/lib/hr/format";
import { managedMoney, statement } from "@/lib/hr/lettings/money";
import { recentMonths } from "@/lib/hr/metrics";

import { useHr } from "../../_components/hr-provider";
import { EmptyState } from "../../_components/page-kit";
import { useDownload } from "../../_components/use-download";

const monthName = (first: string) => formatDate(first, { month: "long", year: "numeric" });

export function Statements() {
  const { data, workspace } = useHr();
  const { canDownload, download } = useDownload();
  const records = data.industry_records;
  const homes = managedMoney(records);
  const landlords = data.customers.filter((customer) =>
    homes.some(({ property }) => property.customer_id === customer.id),
  );
  const months = recentMonths(24).reverse();
  const [landlordId, setLandlordId] = useState(landlords[0]?.id ?? "");
  const [first, setFirst] = useState(months[0].first);
  const landlord = landlords.find((row) => row.id === landlordId) ?? landlords[0];
  const month = months.find((row) => row.first === first) ?? months[0];

  if (!landlord) {
    return (
      <EmptyState
        title="No statements yet"
        description="Link a landlord to a property you manage, then record its rent."
      />
    );
  }
  const shown = homes
    .filter(({ property }) => property.customer_id === landlord.id)
    .map(({ property }) => ({ title: property.title, result: statement(property, records, month.first, month.last) }))
    .filter(({ result }) => result.lines.length > 0 || result.opening !== 0);
  const profile = data.billing_profiles[0];
  const document = (
    <LettingsStatement
      business={{
        name: profile?.business_name ?? workspace.organisation.name,
        address: profile?.address,
        email: profile?.email,
        phone: profile?.phone,
        vat: profile?.vat_number,
      }}
      landlord={landlord.name}
      from={month.first}
      to={month.last}
      homes={shown}
    />
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Landlord statements</CardTitle>
        <CardDescription>Landlords can also see these on their own page.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <NativeSelect
            aria-label="Landlord"
            value={landlord.id}
            onChange={(event) => setLandlordId(event.target.value)}
          >
            {landlords.map((row) => (
              <NativeSelectOption key={row.id} value={row.id}>
                {row.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Month" value={month.first} onChange={(event) => setFirst(event.target.value)}>
            {months.map((row) => (
              <NativeSelectOption key={row.first} value={row.first}>
                {monthName(row.first)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {shown.length > 0 && (
            <PrintButton fileName={`Statement ${landlord.name} ${monthName(month.first)}`}>{document}</PrintButton>
          )}
          {shown.length > 0 && canDownload && (
            <Button
              variant="outline"
              onClick={() =>
                void download(`statement-${month.first.slice(0, 7)}.csv`, [
                  ["Property", "Date", "What for", "In", "Out", "Balance"],
                  ...shown.flatMap(({ title, result }) => [
                    [title, month.first, "Brought forward", null, null, result.opening],
                    ...result.lines.map((row) => [
                      title,
                      String(row.record.data.date),
                      row.record.title,
                      row.moneyIn || null,
                      row.moneyOut || null,
                      row.balance,
                    ]),
                  ]),
                ])
              }
            >
              <Download data-icon="inline-start" />
              Spreadsheet
            </Button>
          )}
        </div>
        {shown.length > 0 ? (
          <div className="rounded-lg border">{document}</div>
        ) : (
          <EmptyState title="Nothing this month" description={`No money was recorded in ${monthName(month.first)}.`} />
        )}
      </CardContent>
    </Card>
  );
}
