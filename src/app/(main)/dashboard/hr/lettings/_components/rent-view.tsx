"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { BanknoteArrowDown, CircleAlert, CircleCheck, Plus } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import {
  expectedBalance,
  managedMoney,
  overdrawn,
  type PropertyMoney,
  type RentAccount,
  rentAccounts,
} from "@/lib/hr/lettings/money";
import type { Customer } from "@/lib/hr/types";
import { findModule, roundPounds, workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, StatGrid, TwoLine } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";
import { MessageButton } from "../../work/_components/lettings/message-button";
import { WorkFormButton } from "../../work/_components/work-form";
import { BankImport } from "./bank-import";
import { LettingsGate } from "./lettings-gate";
import { Statements } from "./statements";
import { useClientMoney } from "./use-client-money";

const TABS = [
  { id: "rent", label: "Rent" },
  { id: "landlords", label: "Pay landlords" },
  { id: "statements", label: "Statements" },
  { id: "bank", label: "Bank check" },
] as const;

function RecordRent({ account, accounts }: Readonly<{ account?: RentAccount; accounts: RentAccount[] }>) {
  const { recordRent } = useClientMoney();
  const today = todayKey();
  const suggested = account ? (account.owed > 0 ? account.owed : account.rent) : undefined;
  return (
    <RecordDialog
      label={
        account ? (
          "Record rent"
        ) : (
          <>
            <Plus data-icon="inline-start" />
            Record rent
          </>
        )
      }
      title={account ? `Rent from ${account.tenancy.title}` : "Record rent"}
      fields={[
        ...(account
          ? []
          : [
              {
                name: "tenancy",
                label: "Tenancy",
                type: "select" as const,
                required: true,
                wide: true,
                options: accounts.map(({ tenancy }) => ({ value: tenancy.id, label: tenancy.title })),
              },
            ]),
        { name: "amount", label: "Amount (£)", type: "number", min: 0.01, step: 0.01, required: true },
        { name: "date", label: "Date it arrived", type: "date", required: true, max: today },
        { name: "reference", label: "Bank reference", wide: true },
      ]}
      initial={{ amount: suggested, date: today }}
      submitLabel="Save payment"
      buttonProps={account ? { size: "sm", variant: account.owed > 0 ? "default" : "outline" } : undefined}
      onSubmit={async (values) => {
        const tenancy = account?.tenancy ?? accounts.find((row) => row.tenancy.id === values.tenancy)?.tenancy;
        return tenancy
          ? recordRent(
              [{ tenancy, date: values.date, amount: roundPounds(Number(values.amount)), reference: values.reference }],
              "Rent recorded",
            )
          : false;
      }}
    />
  );
}

function RentTab({ accounts }: Readonly<{ accounts: RentAccount[] }>) {
  const { can } = useHr();
  return (
    <RecordTable
      title="Who owes rent"
      description="Counted from the date in Track rent from on each tenancy"
      rows={accounts.map((account) => ({ ...account, id: account.tenancy.id }))}
      emptyTitle="No rent is tracked yet"
      emptyDescription="Open a tenancy, choose Edit and fill in Track rent from."
      searchText={(row) => `${row.tenancy.title} ${row.property?.title ?? ""}`}
      columns={[
        {
          header: "Tenant",
          cell: (row) => (
            <TwoLine
              primary={
                <Link className="hover:underline" href={workUrl("tenancies", row.tenancy.id)}>
                  {row.tenancy.title}
                </Link>
              }
              secondary={row.property?.title}
            />
          ),
        },
        { header: "Rent", align: "right", cell: (row) => formatMoney(row.rent) },
        { header: "Next due", cell: (row) => formatDate(row.nextDue) },
        {
          header: "Owed",
          align: "right",
          cell: (row) => (
            <TwoLine
              primary={
                <span className={cn("tabular-nums", row.owed > 0 && "text-destructive")}>
                  {row.owed < 0 ? `${formatMoney(-row.owed)} ahead` : formatMoney(row.owed)}
                </span>
              }
              secondary={row.since ? `Since ${formatDate(row.since)}` : undefined}
            />
          ),
        },
        {
          header: "Actions",
          align: "right",
          cell: (row) =>
            can.manageWork && (
              <RowActions>
                {row.owed > 0 && <MessageButton record={row.tenancy} size="sm" />}
                <RecordRent account={row} accounts={accounts} />
              </RowActions>
            ),
        },
      ]}
    />
  );
}

function PayCard({ landlord, homes }: Readonly<{ landlord: Customer | undefined; homes: PropertyMoney[] }>) {
  const { can } = useHr();
  const { payBill, payLandlord } = useClientMoney();
  const today = todayKey();
  const add = (read: (home: PropertyMoney) => number) =>
    roundPounds(homes.reduce((total, home) => total + read(home), 0));
  const toPay = add((home) => home.toPay);
  const name = landlord?.name ?? "No landlord linked";
  // Homes with nothing to send are left out, so their fees wait until there is.
  const paying = homes.filter((home) => home.toPay > 0);
  const takes = roundPounds(paying.reduce((total, home) => total + Math.max(0, home.feeDue), 0));
  const tax = roundPounds(paying.reduce((total, home) => total + home.taxDue, 0));
  const lines = (home: PropertyMoney): [string, number][] =>
    (
      [
        ["Held for this home", home.held],
        ["Your fee", -home.feeDue],
        ["Tax to hold back", -home.taxDue],
        ["Bills to pay first", -home.billsWaiting.reduce((total, bill) => total + bill.amount, 0)],
        ["Kept back", -Math.min(home.reserve, Math.max(0, home.held))],
      ] as [string, number][]
    ).filter(([label, value]) => value !== 0 || label === "Held for this home");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{name}</CardTitle>
        <CardDescription>{homes.length === 1 ? homes[0].property.title : `${homes.length} properties`}</CardDescription>
        <CardAction>
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(toPay)}</span>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 text-sm">
        {homes.map((home) => (
          <div key={home.property.id} className="flex flex-col gap-2">
            {homes.length > 1 && <h3 className="font-medium">{home.property.title}</h3>}
            <dl className="flex flex-col gap-1">
              {lines(home).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="tabular-nums">{formatMoney(value)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t pt-1 font-medium">
                <dt>To pay the landlord</dt>
                <dd className="tabular-nums">{formatMoney(home.toPay)}</dd>
              </div>
            </dl>
            {home.billsWaiting.map(({ repair, amount }) => (
              <div key={repair.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <span className="min-w-0">
                  <Link className="font-medium hover:underline" href={workUrl("repairs", repair.id)}>
                    {repair.title}
                  </Link>
                  <span className="text-muted-foreground block">Bill of {formatMoney(amount)}</span>
                </span>
                {can.manageWork && (
                  <ConfirmButton
                    label="Bill is paid"
                    title={`Record ${formatMoney(amount)} as paid?`}
                    description="Pay the tradesperson from your client account first. This takes the bill off the landlord's money."
                    confirmLabel="It is paid"
                    buttonProps={{ variant: "outline" }}
                    onConfirm={() => payBill(repair, today, amount)}
                  />
                )}
              </div>
            ))}
          </div>
        ))}
        {can.manageWork && toPay > 0 && landlord && (
          <ConfirmButton
            label={
              <>
                <BanknoteArrowDown data-icon="inline-start" />
                Mark as paid
              </>
            }
            title={`Have you paid ${name} ${formatMoney(toPay)}?`}
            description={`Send the money from your bank first. This records the payment${takes > 0 ? `, takes your fee of ${formatMoney(takes)}` : ""}${tax > 0 ? ` and sets aside ${formatMoney(tax)} for HMRC` : ""}. The app does not move any money.`}
            confirmLabel="Yes, it is paid"
            buttonProps={{ size: "default", variant: "default", className: "self-start" }}
            onConfirm={() => payLandlord(name, paying, today)}
          />
        )}
        {toPay > 0 && !landlord && (
          <p className="text-destructive">
            <Link className="underline underline-offset-4" href={workUrl("properties", homes[0].property.id)}>
              Link a landlord
            </Link>{" "}
            before you pay this out.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function LandlordsTab({ money }: Readonly<{ money: PropertyMoney[] }>) {
  const { data } = useHr();
  const active = money.filter(
    (home) => home.held !== 0 || home.toPay > 0 || home.billsWaiting.length > 0 || home.feeDue !== 0,
  );
  const ids = [...new Set(active.map((home) => home.property.customer_id ?? null))];
  if (ids.length === 0) {
    return (
      <EmptyState
        title="Nothing to pay out"
        description="Record rent first. Each landlord's share shows here."
        icon={CircleCheck}
      />
    );
  }
  const groups = ids
    .map((id) => ({
      id,
      landlord: data.customers.find((row) => row.id === id),
      homes: active.filter((home) => (home.property.customer_id ?? null) === id),
    }))
    .sort(
      (a, b) => b.homes.reduce((sum, home) => sum + home.toPay, 0) - a.homes.reduce((sum, home) => sum + home.toPay, 0),
    );
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      {groups.map((group) => (
        <PayCard key={group.id ?? "none"} landlord={group.landlord} homes={group.homes} />
      ))}
    </div>
  );
}

function BankTab() {
  const { data, can } = useHr();
  const [bank, setBank] = useState("");
  const { landlords, deposits, total } = expectedBalance(data.industry_records);
  const minus = overdrawn(data.industry_records);
  const typed = bank.trim() === "" ? null : roundPounds(Number(bank));
  const difference = typed === null || Number.isNaN(typed) ? null : roundPounds(typed - total);
  const ledger = findModule("client_money");

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Does your client account match?</CardTitle>
          <CardDescription>Compare what should be there with what your bank says today.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <dl className="flex flex-col gap-1 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Landlords' money</dt>
              <dd className="tabular-nums">{formatMoney(landlords)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Deposits you still hold</dt>
              <dd className="tabular-nums">{formatMoney(deposits)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t pt-1 font-medium">
              <dt>Should be in the bank</dt>
              <dd className="tabular-nums">{formatMoney(total)}</dd>
            </div>
          </dl>
          <Field>
            <FieldLabel htmlFor="bank-balance">Balance on your bank statement (£)</FieldLabel>
            <Input
              id="bank-balance"
              type="number"
              step={0.01}
              className="max-w-56"
              value={bank}
              onChange={(event) => setBank(event.target.value)}
            />
            <FieldDescription>This is not saved.</FieldDescription>
          </Field>
          {difference !== null && (
            <Alert variant={difference === 0 ? "default" : "destructive"} role="status">
              {difference === 0 ? <CircleCheck /> : <CircleAlert />}
              <AlertTitle>
                {difference === 0
                  ? "It matches to the penny"
                  : `${formatMoney(Math.abs(difference))} ${difference > 0 ? "too much" : "too little"} in the bank`}
              </AlertTitle>
              <AlertDescription>
                {difference === 0
                  ? "Your records and your bank agree."
                  : difference > 0
                    ? "Look for rent that has arrived but is not recorded, or a payment you recorded but have not sent."
                    : "Look for a payment that left the bank but is not recorded, or rent recorded twice."}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Every line</CardTitle>
          <CardDescription>
            Rent, bills, fees, payments and deposits. Open one to correct it. Every change is kept in the company's
            history.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-4">
          {minus.map((home) => (
            <p key={home.property.id} className="text-destructive text-sm">
              {home.property.title} is {formatMoney(-home.held)} overdrawn. One landlord's money must never pay for
              another's.
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            <Link className={buttonVariants({ variant: "outline" })} href={workUrl("client_money")}>
              See every line
            </Link>
            {can.manageWork && ledger && (
              <WorkFormButton
                module={ledger}
                starting={{ date: todayKey() }}
                buttonProps={{ variant: "outline" }}
                label={
                  <>
                    <Plus data-icon="inline-start" />
                    Add another line
                  </>
                }
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RentPage() {
  const { data, can } = useHr();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("rent");
  const records = data.industry_records;
  const accounts = rentAccounts(records, todayKey());
  const money = managedMoney(records);
  const late = accounts.filter((account) => account.owed > 0);
  const add = (values: number[]) => formatMoney(values.reduce((total, value) => total + value, 0));

  return (
    <>
      <PageHeader
        section="Money"
        title="Rent & landlords"
        description="See who owes rent, what each landlord is due, and whether your client account matches the bank."
      >
        {can.manageWork && accounts.length > 0 && (
          <>
            <BankImport />
            <RecordRent accounts={accounts} />
          </>
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Rent owed", value: add(late.map((account) => account.owed)), note: `${late.length} behind` },
          {
            label: "Ready to pay landlords",
            value: add(money.map((home) => home.toPay)),
            note: "After fees and bills",
          },
          {
            label: "Your fees to take",
            value: add(money.map((home) => Math.max(0, home.feeDue))),
            note: "Taken when you pay the landlord",
          },
          {
            label: "Held for landlords",
            value: formatMoney(expectedBalance(records).landlords),
            note: "In your client account",
          },
        ]}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose what to see">
        {TABS.map(({ id, label }) => (
          <Button
            key={id}
            variant={tab === id ? "secondary" : "ghost"}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
            {id === "rent" && late.length > 0 && <Badge variant="destructive">{late.length}</Badge>}
          </Button>
        ))}
      </div>
      {tab === "rent" && <RentTab accounts={accounts} />}
      {tab === "landlords" && <LandlordsTab money={money} />}
      {tab === "statements" && <Statements />}
      {tab === "bank" && <BankTab />}
    </>
  );
}

export function RentView() {
  return (
    <LettingsGate>
      <RentPage />
    </LettingsGate>
  );
}
