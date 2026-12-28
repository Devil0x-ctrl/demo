"use client";

import type { ReactNode } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { ArrowRight, CalendarPlus, Check, CircleCheck, CircleDashed, Copy, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { addDays, formatDate, formatMoney, todayKey } from "@/lib/hr/format";
import { applicantsFor, type HomeMatch, homesFor } from "@/lib/hr/lettings/match";
import { writeAdvert } from "@/lib/hr/lettings/messages";
import { isManaged, propertyMoney, rentAccount } from "@/lib/hr/lettings/money";
import { moveInSteps } from "@/lib/hr/lettings/move-in";
import { propertyDateField } from "@/lib/hr/lettings/safety";
import type { WorkRecord, WorkValues } from "@/lib/hr/types";
import { findModule, needsLandlord, nextPlanned, num, REPAIR_DAYS, text, workUrl } from "@/lib/hr/work";

import { useHr } from "../../../_components/hr-provider";
import { ConfirmButton } from "../../../_components/record-dialog";
import { WorkFormButton } from "../work-form";
import { Conversation } from "./conversation";
import { copyText, MessageButton } from "./message-button";
import { PrivateLinkCard } from "./private-link";

function Panel({
  title,
  description,
  action,
  children,
}: Readonly<{ title: string; description?: string; action?: ReactNode; children?: ReactNode }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {children && <CardContent className="flex flex-col gap-3">{children}</CardContent>}
    </Card>
  );
}

const newModule = (id: string) => {
  const module = findModule(id);
  if (!module) throw new Error(`Unknown kind of record: ${id}`);
  return module;
};

function Matches({ matches, show }: Readonly<{ matches: HomeMatch[]; show: "property" | "applicant" }>) {
  if (matches.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {show === "property"
          ? "Nothing on your books fits yet. New homes show here as you add them."
          : "Nobody on your list fits yet. New applicants show here as you add them."}
      </p>
    );
  }
  return (
    <ItemGroup>
      {matches.slice(0, 6).map((match) => {
        const target = match[show];
        return (
          <Item key={target.id} size="sm" variant="outline">
            <ItemContent>
              <ItemTitle>{target.title}</ItemTitle>
              <ItemDescription className="line-clamp-none">
                {match.good.join(". ")}
                {match.check.length > 0 && `. To check: ${match.check.join(". ")}`}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge variant={match.score >= 80 ? "secondary" : "outline"}>
                {match.score >= 80 ? "Great fit" : match.score >= 60 ? "Good fit" : "Possible"}
              </Badge>
              <WorkFormButton
                module={newModule("viewings")}
                parentId={match.property.id}
                starting={{ title: match.applicant.title, phone: match.applicant.data.phone ?? null, date: todayKey() }}
                buttonProps={{ size: "sm", variant: "ghost" }}
                label="Book viewing"
              />
              <Link
                className={buttonVariants({ size: "sm", variant: "ghost" })}
                href={workUrl(target.module, target.id)}
              >
                Open
              </Link>
            </ItemActions>
          </Item>
        );
      })}
    </ItemGroup>
  );
}

function PropertyPanel({ record }: Readonly<{ record: WorkRecord }>) {
  const { data } = useHr();
  const records = data.industry_records;
  const isOnMarket = ["preparing", "available"].includes(record.status) && record.data.listing === "rent";
  const advert = writeAdvert(record);
  const money = propertyMoney(record, records);
  return (
    <>
      {isManaged(record) && (
        <Panel
          title="Landlord's money"
          description={
            money.held === 0 ? "Nothing is held for this home." : `You hold ${formatMoney(money.held)} for this home.`
          }
          action={
            <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/dashboard/hr/lettings/rent">
              Rent & landlords
            </Link>
          }
        />
      )}
      {isOnMarket && (
        <>
          <Panel title="People who may want it" description="Matched on rent, bedrooms, area, date and pets.">
            <Matches matches={applicantsFor(record, records)} show="applicant" />
          </Panel>
          <Panel
            title="Advert"
            description={
              advert.missing.length > 0
                ? `Add these to make it better: ${advert.missing.join(", ")}.`
                : "Written from your answers. Paste it wherever you advertise."
            }
            action={
              <Button size="sm" variant="outline" onClick={() => void copyText(advert.body)}>
                <Copy data-icon="inline-start" />
                Copy
              </Button>
            }
          >
            <p className="text-sm break-words whitespace-pre-line">{advert.body}</p>
          </Panel>
        </>
      )}
      {record.customer_id && record.data.listing === "rent" && (
        <PrivateLinkCard
          kind="landlord"
          id={record.customer_id}
          name={data.customers.find((row) => row.id === record.customer_id)?.name}
        />
      )}
    </>
  );
}

function OfferPanel({ record }: Readonly<{ record: WorkRecord }>) {
  const { data, insert, update } = useHr();
  const router = useRouter();
  if (record.status !== "agreed") return null;
  const start = async () => {
    const { data: offer } = record;
    const applicant = data.industry_records.find((row) => row.id === offer.applicant);
    const details: WorkValues = {
      kind: offer.kind,
      monthly_rent: offer.rent,
      start_date: offer.start_date,
      rent_from: offer.start_date,
    };
    for (const name of ["phone", "email"]) if (applicant?.data[name]) details[name] = applicant.data[name];
    if (offer.holding_deposit) details.holding_deposit = offer.holding_deposit;
    // The home decides if you collect the rent at all.
    const home = data.industry_records.find((row) => row.id === record.parent_id);
    if (!isManaged(home)) delete details.rent_from;
    const created = await insert(
      "industry_records",
      [
        {
          module: "tenancies",
          title: record.title,
          status: "referencing",
          customer_id: null,
          parent_id: record.parent_id,
          data: details,
        },
      ],
      "Tenancy started",
    );
    if (!created) return;
    await update("industry_records", record.id, { status: "started" });
    if (home) await update("industry_records", home.id, { status: "under_offer" });
    if (applicant) await update("industry_records", applicant.id, { status: "offer" });
    router.push(workUrl("tenancies", created[0].id));
  };
  return (
    <Panel
      title="Ready to start the tenancy"
      description="This makes the tenancy from the offer and gives you the move-in list."
      action={
        <ConfirmButton
          label="Start the tenancy"
          title={`Start a tenancy for ${record.title}?`}
          description="The home moves to Offer agreed. You can change any detail afterwards."
          confirmLabel="Start the tenancy"
          buttonProps={{ variant: "default" }}
          onConfirm={start}
        />
      }
    />
  );
}

function MoveInList({ record }: Readonly<{ record: WorkRecord }>) {
  const { data, update } = useHr();
  const steps = moveInSteps(record, data.industry_records);
  const done = steps.filter((step) => step.done).length;
  if (record.status === "ended" || (record.status === "active" && done === steps.length)) return null;
  const next = steps.find((step) => !step.done);
  return (
    <Panel title="Move-in list" description={`${done} of ${steps.length} done`}>
      <ol className="flex flex-col">
        {steps.map((step) => (
          <li key={step.id} className="flex flex-wrap items-center gap-3 border-b py-3 last:border-0">
            {step.done ? (
              <CircleCheck className="size-5 shrink-0" aria-label="Done" />
            ) : (
              <CircleDashed className="text-muted-foreground size-5 shrink-0" aria-label="Not done yet" />
            )}
            <span className="min-w-40 flex-1">
              <span className="block font-medium">{step.title}</span>
              <span className="text-muted-foreground block text-sm">
                {step.done ? `Done on ${formatDate(step.done)}` : step.hint}
              </span>
            </span>
            {!step.done &&
              (step.field ? (
                <Button
                  size="sm"
                  variant={step === next ? "default" : "outline"}
                  onClick={() =>
                    void update(
                      "industry_records",
                      record.id,
                      { data: { ...record.data, [step.field as string]: todayKey() } },
                      step.title,
                    )
                  }
                >
                  Done today
                </Button>
              ) : (
                <WorkFormButton
                  module={newModule("inspections")}
                  parentId={record.parent_id ?? undefined}
                  starting={{
                    kind: "check_in",
                    title: `Inventory for ${record.title}`.slice(0, 200),
                    tenancy: record.id,
                    date: text(record.data.start_date),
                  }}
                  buttonProps={{ size: "sm", variant: step === next ? "default" : "outline" }}
                  label="Book it"
                />
              ))}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function TenancyPanel({ record }: Readonly<{ record: WorkRecord }>) {
  const { data } = useHr();
  const account = rentAccount(record, data.industry_records, todayKey());
  return (
    <>
      <MoveInList record={record} />
      {record.data.rent_from && (
        <Panel
          title={
            account.owed > 0
              ? `${formatMoney(account.owed)} rent owed`
              : account.owed < 0
                ? `Paid ahead by ${formatMoney(-account.owed)}`
                : "Rent is up to date"
          }
          description={
            account.since
              ? `The oldest unpaid rent was due on ${formatDate(account.since)}.`
              : account.nextDue
                ? `Next rent day is ${formatDate(account.nextDue)}.`
                : "No more rent is due."
          }
          action={
            <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/dashboard/hr/lettings/rent">
              Record rent
            </Link>
          }
        />
      )}
      <PrivateLinkCard kind="tenant" id={record.id} name={record.title} />
    </>
  );
}

function RepairPanel({ record }: Readonly<{ record: WorkRecord }>) {
  const { data, update } = useHr();
  const home = data.industry_records.find((row) => row.id === record.parent_id);
  const trade = data.industry_records.find((row) => row.id === record.data.trade);
  const waits = needsLandlord(record.data, num(home?.data.spend_limit));
  const isOpen = record.status !== "completed";
  return (
    <>
      {waits && isOpen && home?.customer_id && (
        <Panel
          title={`Landlord to agree ${formatMoney(num(record.data.quote))}`}
          description="Send them their page to answer online, or record what they told you."
          action={
            <ConfirmButton
              label="They said yes"
              title="Record that the landlord agreed?"
              description={`This saves today's date and the price, ${formatMoney(num(record.data.quote))}.`}
              confirmLabel="They agreed"
              buttonProps={{ variant: "default" }}
              onConfirm={() =>
                update(
                  "industry_records",
                  record.id,
                  { data: { ...record.data, landlord_approved: todayKey(), approved_quote: num(record.data.quote) } },
                  "Landlord's answer saved",
                )
              }
            />
          }
        />
      )}
      {num(record.data.cost) > 0 && !record.data.paid_by && isManaged(home) && (
        <Panel
          title={`Who pays the ${formatMoney(num(record.data.cost))}?`}
          description="If it comes from the rent, it is held back before you pay the landlord."
        >
          <div className="flex flex-wrap gap-2">
            {newModule("repairs")
              .fields.find((field) => field.name === "paid_by")
              ?.options?.map((option) => (
                <Button
                  key={option.value}
                  variant="outline"
                  onClick={() =>
                    void update(
                      "industry_records",
                      record.id,
                      { data: { ...record.data, paid_by: option.value } },
                      "Saved",
                    )
                  }
                >
                  {option.label}
                </Button>
              ))}
          </div>
        </Panel>
      )}
      <Conversation key={record.id} recordId={record.id} />
      {waits && isOpen && home?.customer_id && <PrivateLinkCard kind="landlord" id={home.customer_id} />}
      {isOpen && (
        <PrivateLinkCard
          kind="trade"
          id={record.id}
          name={trade?.title ?? (text(record.data.contractor) || undefined)}
        />
      )}
    </>
  );
}

const REPAIR_KIND: Record<string, string> = {
  gas: "heating",
  boiler_service: "heating",
  eicr: "electrical",
  alarms: "electrical",
  pat: "electrical",
};

function PlannedPanel({ record }: Readonly<{ record: WorkRecord }>) {
  const { data, insert, update } = useHr();
  const router = useRouter();
  const today = todayKey();
  const due = nextPlanned(record.data);
  const home = data.industry_records.find((row) => row.id === record.parent_id);
  const open = data.industry_records.find(
    (row) =>
      row.module === "repairs" &&
      row.parent_id === record.parent_id &&
      row.title === record.title &&
      row.status !== "completed",
  );
  const finish = async () => {
    const saved = await update(
      "industry_records",
      record.id,
      { data: { ...record.data, last_done: today } },
      "Date saved. The next one is worked out for you.",
    );
    // The same date is kept on the home, so both always agree.
    const field = propertyDateField(text(record.data.kind));
    if (saved && home && field) await update("industry_records", home.id, { data: { ...home.data, [field]: today } });
  };
  const book = async () => {
    const wanted = due && due > today ? due : addDays(today, REPAIR_DAYS.urgent);
    const created = await insert(
      "industry_records",
      [
        {
          module: "repairs",
          title: record.title,
          status: "reported",
          customer_id: null,
          parent_id: record.parent_id,
          data: {
            kind: REPAIR_KIND[text(record.data.kind)] ?? "other",
            priority: "routine",
            reported_on: today,
            fix_by: wanted,
            job_details: `Planned job: ${record.title}.`,
            ...(record.data.trade ? { trade: record.data.trade } : {}),
            ...(num(record.data.cost) > 0 ? { quote: num(record.data.cost) } : {}),
          },
        },
      ],
      "Job made",
    );
    if (created) router.push(workUrl("repairs", created[0].id));
  };
  return (
    <Panel
      title={due ? `Next due on ${formatDate(due)}` : "No date yet"}
      description="Book it with a tradesperson, or record that it is done."
    >
      <div className="flex flex-wrap gap-2">
        {open ? (
          <Link className={buttonVariants()} href={workUrl("repairs", open.id)}>
            Open the job
            <ArrowRight data-icon="inline-end" />
          </Link>
        ) : (
          <Button onClick={() => void book()}>
            <CalendarPlus data-icon="inline-start" />
            Book it
          </Button>
        )}
        <ConfirmButton
          label={
            <>
              <Check data-icon="inline-start" />
              Done today
            </>
          }
          title={`Was "${record.title}" done today?`}
          description="Today becomes the last date. Choose Edit instead for another day."
          confirmLabel="Yes, done today"
          buttonProps={{ size: "default", variant: "outline" }}
          onConfirm={finish}
        />
      </div>
    </Panel>
  );
}

function InspectionPanel({ record }: Readonly<{ record: WorkRecord }>) {
  return (
    <Panel
      title="Found a problem?"
      description="Turn it into a repair for this home."
      action={
        <WorkFormButton
          module={newModule("repairs")}
          parentId={record.parent_id ?? undefined}
          starting={{
            priority: "routine",
            reported_on: todayKey(),
            fix_by: addDays(todayKey(), REPAIR_DAYS.routine),
            reported_by: "Inspection",
          }}
          buttonProps={{ size: "sm", variant: "outline" }}
          label={
            <>
              <Wrench data-icon="inline-start" />
              Add a repair
            </>
          }
        />
      }
    />
  );
}

/** Extra help beside a lettings record. Shows nothing for any other kind. */
export function LettingsPanel({ record, canManage }: Readonly<{ record: WorkRecord; canManage: boolean }>) {
  const { data } = useHr();
  if (!canManage) return null;
  switch (record.module) {
    case "properties":
      return <PropertyPanel record={record} />;
    case "applicants":
      return (
        <Panel title="Homes that fit" description="Best first. It never looks at children, benefits or background.">
          <Matches matches={homesFor(record, data.industry_records)} show="property" />
        </Panel>
      );
    case "offers":
      return <OfferPanel record={record} />;
    case "tenancies":
      return <TenancyPanel record={record} />;
    case "repairs":
      return <RepairPanel record={record} />;
    case "planned_work":
      return <PlannedPanel record={record} />;
    case "inspections":
      return <InspectionPanel record={record} />;
    default:
      return null;
  }
}

const WITH_MESSAGES = new Set([
  "tenancies",
  "repairs",
  "inspections",
  "applicants",
  "landlord_leads",
  "offers",
  "tenancy_notices",
]);

export function LettingsWide({ record }: Readonly<{ record: WorkRecord }>) {
  const { can } = useHr();
  if (!can.manageWork || !WITH_MESSAGES.has(record.module)) return null;
  return (
    <div className="empty:hidden">
      <MessageButton record={record} />
    </div>
  );
}
