"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Download, FileSpreadsheet, FileText, HandCoins, Landmark, Plus, Users, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { type ChartConfig, ChartTooltip } from "@/components/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { platformName } from "@/lib/hr/donations/platforms";
import {
  amountOf,
  byMonth,
  byPlatform,
  giftAidOf,
  hasArrived,
  inPeriod,
  PERIODS,
  type Period,
  periodRange,
  summarise,
  toClaim,
} from "@/lib/hr/donations/summary";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import type { IndustryRecord } from "@/lib/hr/types";
import { findModule, findStatus, kindLabel, moduleAccess, workUrl } from "@/lib/hr/work";
import { num, text } from "@/lib/hr/work/helpers";

import { CHART_BLUE, ChartCard, ChartTip, PeriodPicker } from "../../../_components/chart-card";
import { AXIS, COLUMN, CURSOR, plural, RankedChart, shortMoney, shortMonth } from "../../../_components/hr-charts";
import { useHr } from "../../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, TwoLine } from "../../../_components/page-kit";
import { useDownload } from "../../../_components/use-download";
import { WorkFormButton } from "../work-form";
import { WorkStatusBadge } from "../work-parts";
import { GiftAidButton } from "./gift-aid-dialog";
import { ImportButton } from "./import-dialog";
import { PlatformLinks } from "./platform-links";

const DIRECT = "direct";
const SHOW = {
  all: "All gifts",
  claim: "Gift Aid to claim",
  regular: "Regular gifts",
  corporate: "From companies",
  pledged: "Promised",
  refunded: "Money given back",
} as const;
type Show = keyof typeof SHOW;

const matches = (row: IndustryRecord, show: Show) => {
  if (show === "claim") return toClaim(row);
  if (show === "regular" || show === "corporate") return row.data.kind === show;
  if (show === "pledged") return row.status === "pledged";
  if (show === "refunded") return row.status === "refunded" || num(row.data.refunded_amount) > 0;
  return true;
};

const monthConfig = { amount: { label: "Received", theme: CHART_BLUE } } satisfies ChartConfig;
const MONTHS = [
  { value: 6, label: "6 months" },
  { value: 12, label: "1 year" },
];

function MonthChart({ donations }: Readonly<{ donations: IndustryRecord[] }>) {
  const [months, setMonths] = useState(12);
  const rows = byMonth(donations, months);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return (
    <ChartCard
      title="Donations by month"
      description="Money received, before fees and Gift Aid"
      headline={formatMoney(total)}
      note={`since ${rows[0].month}`}
      config={monthConfig}
      columns={["Month", "Gifts", "Received"]}
      rows={rows.map((row) => [row.month, row.gifts, formatMoney(row.amount)])}
      isEmpty={total === 0}
      emptyTitle="No donations in these months"
      controls={<PeriodPicker label="Months shown" value={months} options={MONTHS} onChange={setMonths} />}
    >
      <BarChart accessibilityLayer data={rows} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickFormatter={shortMonth} minTickGap={4} {...AXIS} />
        <YAxis width={56} tickFormatter={shortMoney} {...AXIS} />
        <ChartTooltip
          cursor={CURSOR}
          content={
            <ChartTip<(typeof rows)[number]>
              read={(row) => ({
                title: row.month,
                lines: [
                  ["Received", formatMoney(row.amount)],
                  ["Gifts", String(row.gifts)],
                ],
              })}
            />
          }
        />
        <Bar dataKey="amount" fill="var(--color-amount)" {...COLUMN} />
      </BarChart>
    </ChartCard>
  );
}

/** Every gift from every platform in one place, with Gift Aid worked out. */
export function DonationsView() {
  const { data, can } = useHr();
  const { canDownload, download, downloadExcel } = useDownload();
  const router = useRouter();
  const [period, setPeriod] = useState<Period>("365");
  const [platform, setPlatform] = useState("");
  const [show, setShow] = useState<Show>("all");
  const module = findModule("donations");
  const access = module && moduleAccess(module, can);

  if (!module || !access?.view) {
    return <EmptyState title="This page is private" description="Ask an administrator if you need access." />;
  }

  const today = todayKey();
  const all = data.industry_records.filter((row) => row.module === "donations");
  const fromPlatform = all.filter((row) => !platform || (text(row.data.platform) || DIRECT) === platform);
  const range = periodRange(period, today);
  const inView = fromPlatform.filter((row) => inPeriod(row, range));
  const shown = inView
    .filter((row) => matches(row, show))
    .sort((a, b) => text(b.data.received_on).localeCompare(text(a.data.received_on)));
  const totals = summarise(inView);
  const platforms = byPlatform(inView);
  const used = [...new Set(all.map((row) => text(row.data.platform) || DIRECT))];
  const stage = (row: IndustryRecord) => findStatus(module, row)?.label ?? row.status;

  const listRows = () => [
    [
      "Date",
      "Donor",
      "Email",
      "Type",
      "Came from",
      "Campaign or page",
      "Amount",
      "Fee",
      "Gift Aid",
      "Total with Gift Aid",
      "Who claims it",
      "Given back",
      "Stage",
      "Donation number",
    ],
    ...shown.map((row) => [
      row.data.received_on,
      row.title,
      row.data.email ?? null,
      kindLabel(module, row),
      platformName(row.data.platform),
      row.data.campaign ?? null,
      amountOf(row),
      num(row.data.fee),
      giftAidOf(row),
      hasArrived(row) ? Math.round((amountOf(row) + giftAidOf(row)) * 100) / 100 : 0,
      row.data.gift_aid === "yes" ? (row.data.gift_aid_by === "platform" ? "Platform" : "Us") : null,
      num(row.data.refunded_amount),
      stage(row),
      row.external_ref?.split(":").slice(1).join(":") ?? null,
    ]),
  ];
  const saveExcel = () =>
    downloadExcel(`donations-${today}.xlsx`, [
      { name: "Donations", rows: listRows() },
      {
        name: "By month",
        rows: [
          ["Month", "Gifts", "Received"],
          ...byMonth(fromPlatform, 12).map((row) => [row.month, row.gifts, row.amount]),
        ],
      },
      {
        name: "By platform",
        rows: [["Platform", "Gifts", "Received"], ...platforms.map((row) => [row.name, row.count, row.amount])],
      },
    ]);

  return (
    <>
      <PageHeader
        section="Your work"
        title="Donations"
        description="Every gift from every platform in one place, with Gift Aid worked out."
      >
        {canDownload && access.manage && shown.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download data-icon="inline-start" />
              Download
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => void saveExcel()}>
                <FileSpreadsheet />
                Excel, with totals
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void download(`donations-${today}.csv`, listRows())}>
                <FileText />
                CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {access.manage && (
          <>
            {all.length > 0 && <GiftAidButton donations={all} />}
            <ImportButton />
            <WorkFormButton
              module={module}
              label={
                <>
                  <Plus data-icon="inline-start" />
                  New donation
                </>
              }
              onSaved={(record) => router.push(workUrl("donations", record.id))}
            />
          </>
        )}
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        <NativeSelect aria-label="Period" value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
          {Object.entries(PERIODS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Platform" value={platform} onChange={(event) => setPlatform(event.target.value)}>
          <NativeSelectOption value="">Every platform</NativeSelectOption>
          {used.map((id) => (
            <NativeSelectOption key={id} value={id}>
              {platformName(id === DIRECT ? null : id)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      <StatGrid
        stats={[
          {
            label: "Received",
            value: formatMoney(totals.received),
            note: plural(totals.count, "gift"),
            icon: HandCoins,
          },
          {
            label: "After platform fees",
            value: formatMoney(Math.round((totals.received - totals.fees) * 100) / 100),
            note: `${formatMoney(totals.fees)} in fees`,
            icon: Wallet,
          },
          {
            label: "Gift Aid for you to claim",
            value: formatMoney(totals.toClaim),
            note: `On ${plural(totals.toClaimCount, "gift")}`,
            icon: Landmark,
          },
          {
            label: "Donors",
            value: totals.donors,
            note: `${totals.gaveAgain} gave more than once`,
            icon: Users,
          },
        ]}
      />

      <section aria-label="Charts" className="grid gap-4 lg:grid-cols-2">
        <MonthChart donations={fromPlatform} />
        <RankedChart
          title="Where it came from"
          description={PERIODS[period]}
          headline={formatMoney(totals.received)}
          note={`from ${plural(platforms.length, "place")}`}
          rowName="Platform"
          column="Received"
          rows={platforms.map((row) => ({ name: row.name, value: row.amount }))}
          show={formatMoney}
          emptyTitle="No donations in this period"
        />
      </section>

      <RecordTable
        key={`${period}-${platform}-${show}`}
        title="Your donations"
        rows={shown}
        emptyTitle={all.length === 0 ? "No donations yet" : "Nothing here"}
        emptyDescription={
          all.length === 0 ? "Import a file, link a platform or add one by hand." : "Try another period or filter."
        }
        searchText={(row) =>
          [row.title, row.data.email, row.data.campaign, row.external_ref, platformName(row.data.platform)].join(" ")
        }
        toolbar={
          <NativeSelect aria-label="Show" value={show} onChange={(event) => setShow(event.target.value as Show)}>
            {Object.entries(SHOW).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        }
        columns={[
          {
            header: "Donor",
            cell: (row) => (
              <TwoLine
                primary={
                  <Link className="hover:underline" href={workUrl("donations", row.id)}>
                    {row.title}
                  </Link>
                }
                secondary={[kindLabel(module, row), text(row.data.campaign)].filter(Boolean).join(" · ")}
              />
            ),
          },
          { header: "Date", cell: (row) => formatDate(text(row.data.received_on)) },
          { header: "Came from", cell: (row) => platformName(row.data.platform) },
          { header: "Stage", cell: (row) => <WorkStatusBadge module={module} record={row} /> },
          {
            header: "Gift Aid",
            align: "right",
            cell: (row) => (giftAidOf(row) > 0 ? formatMoney(giftAidOf(row)) : "—"),
          },
          { header: "Amount", align: "right", cell: (row) => formatMoney(amountOf(row)) },
        ]}
      />

      <PlatformLinks />
    </>
  );
}
