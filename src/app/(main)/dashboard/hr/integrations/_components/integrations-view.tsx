"use client";

import { type ReactNode, useEffect, useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import {
  Bot,
  Building2,
  CalendarDays,
  CalendarSync,
  FileSpreadsheet,
  type LucideIcon,
  Mail,
  MessageSquare,
  MessagesSquare,
  UserRoundCheck,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { isUkRegion, UK_REGIONS } from "@/lib/hr/bank-holidays";
import { formatDate, todayKey } from "@/lib/hr/format";

import { CalendarLinkButton } from "../../_components/calendar-link";
import { callApi } from "../../_components/call-api";
import { useHr } from "../../_components/hr-provider";
import { NotReadyNotice } from "../../_components/not-ready-notice";
import { EmptyState, PageHeader } from "../../_components/page-kit";
import { ConfirmButton } from "../../_components/record-dialog";
import { useBankHolidays } from "../../_components/use-bank-holidays";
import { AlertChoices, ConnectButton } from "./connect-service";

type State = "on" | "off" | "setup" | "file";
const STATES: Record<State, string> = {
  on: "Connected",
  off: "Not connected",
  setup: "Not in the demo",
  file: "File export",
};

function Service({
  icon: Icon,
  name,
  description,
  state,
  children,
  footer,
}: Readonly<{
  icon: LucideIcon;
  name: string;
  description: string;
  state: State;
  children?: ReactNode;
  footer?: ReactNode;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="size-4" aria-hidden="true" />
          {name}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Badge variant={state === "on" ? "secondary" : "outline"}>{STATES[state]}</Badge>
        </CardAction>
      </CardHeader>
      {children && <CardContent className="flex flex-1 flex-col gap-3 text-sm">{children}</CardContent>}
      {footer && <CardFooter className="mt-auto flex-wrap gap-2">{footer}</CardFooter>}
    </Card>
  );
}

function BankHolidays() {
  const { data, insert, update, remove } = useHr();
  const { isOn, holidays, ready } = useBankHolidays();
  const saved = data.integrations.find((row) => row.kind === "bank_holidays");
  const region = saved?.settings.region;
  const next = holidays.find((holiday) => holiday.date >= todayKey());

  const change = async (value: string) => {
    if (!value) {
      if (saved) await remove("integrations", saved.id, "Bank holidays switched off");
    } else if (saved) await update("integrations", saved.id, { settings: { region: value } }, "Bank holidays updated");
    else await insert("integrations", [{ kind: "bank_holidays", settings: { region: value } }], "Bank holidays are on");
  };

  return (
    <Service
      icon={CalendarDays}
      name="UK bank holidays"
      description="The official GOV.UK dates, left out when leave days are counted."
      state={isOn ? "on" : "off"}
    >
      <NativeSelect
        aria-label="Bank holidays for"
        value={isUkRegion(region) ? region : ""}
        onChange={(event) => void change(event.target.value)}
      >
        <NativeSelectOption value="">Off</NativeSelectOption>
        {Object.entries(UK_REGIONS).map(([value, label]) => (
          <NativeSelectOption key={value} value={value}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {isOn && (
        <p className="text-muted-foreground">
          {!ready
            ? "Loading the dates from GOV.UK. If this stays here, GOV.UK could not be reached."
            : next
              ? `Next: ${next.title}, ${formatDate(next.date)}.`
              : "GOV.UK has not published more dates yet."}
        </p>
      )}
    </Service>
  );
}

export function IntegrationsView({ canEmail, signInWith }: Readonly<{ canEmail: boolean; signInWith: string[] }>) {
  const { workspace, data, can, remove, reload } = useHr();
  const isLive = workspace.mode === "live";
  const [canStore, setCanStore] = useState(true);
  const [ownAi, setOwnAi] = useState(false);

  useEffect(() => {
    if (!can.connect) return;
    let current = true;
    void callApi<{ canStore: boolean; connections: { status: string }[] }>("/api/hr/ai", "GET").then((result) => {
      if (!current || !result.ok) return;
      setCanStore(result.data.canStore);
      setOwnAi(result.data.connections.some((row) => row.status === "active"));
    });
    return () => {
      current = false;
    };
  }, [can.connect]);

  if (!can.connect) {
    return (
      <EmptyState title="This page is for owners and IT" description="Ask an owner if you need a service connected." />
    );
  }

  const find = (kind: string) => data.integrations.find((row) => row.kind === kind);
  const keyed = (kind: "slack" | "teams" | "companies_house" | "resend"): { state: State; footer?: ReactNode } => {
    const saved = find(kind);
    if (!isLive) return { state: "setup" };
    return {
      state: saved ? "on" : "off",
      footer: canStore && (
        <>
          <ConnectButton kind={kind} isConnected={Boolean(saved)} onConnected={reload} />
          {saved && (
            <ConfirmButton
              label="Disconnect"
              title="Disconnect this service?"
              description="Its saved key is deleted. You can connect it again later."
              confirmLabel="Disconnect"
              onConfirm={() => remove("integrations", saved.id, "Disconnected")}
            />
          )}
        </>
      ),
    };
  };

  return (
    <>
      <PageHeader
        section="Company / Integrations"
        title="Integrations"
        description="Connect the tools your team already uses. Each connection is tested before it is saved."
      />
      {!isLive && (
        <Alert>
          <Building2 />
          <AlertTitle>Some of these need your own account</AlertTitle>
          <AlertDescription>
            Bank holidays, your own AI and file exports work in the demo. The rest work in your own workspace.
          </AlertDescription>
        </Alert>
      )}
      {isLive && !canStore && <NotReadyNotice what="Connecting Slack, Teams, email and Companies House" />}
      <section aria-label="Services" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Service
          icon={Bot}
          name="Your own AI"
          description="Claude, ChatGPT, Gemini, Mistral, Grok, Groq or OpenRouter, with your own API key."
          state={ownAi ? "on" : "off"}
          footer={
            <Link className={cn(buttonVariants({ size: "sm" }))} href="/dashboard/hr/ai-settings">
              Open AI & security
            </Link>
          }
        />
        <Service
          icon={MessageSquare}
          name="Slack"
          description="Get told in a channel when leave, expenses or HR questions come in."
          {...keyed("slack")}
        >
          <AlertChoices kind="slack" />
        </Service>
        <Service
          icon={MessagesSquare}
          name="Microsoft Teams"
          description="The same alerts in a Teams channel or chat."
          {...keyed("teams")}
        >
          <AlertChoices kind="teams" />
        </Service>
        <Service
          icon={CalendarSync}
          name="Google, Outlook & Apple calendars"
          description="Each person gets a private link that keeps shifts and leave in their own calendar."
          state={isLive ? "on" : "setup"}
          footer={<CalendarLinkButton />}
        />
        <BankHolidays />
        <Service
          icon={Building2}
          name="Companies House"
          description="Find a UK company and add it as a customer with its registered address."
          {...keyed("companies_house")}
        />
        <Service
          icon={FileSpreadsheet}
          name="Xero"
          description="Save your invoices in Xero's import layout, then upload the file in Xero."
          state="file"
          footer={
            can.finance && (
              <Link className={cn(buttonVariants({ size: "sm", variant: "outline" }))} href="/dashboard/hr/invoices">
                Go to invoices
              </Link>
            )
          }
        >
          <p className="text-muted-foreground">
            Check the account code and VAT type in Xero before you approve them. If you have CIS taken off, switch CIS
            on in Xero first. Labour then goes to Xero's own CIS account, and Xero works out the deduction. The CIS
            summary on the invoices page lists each one to check against.
          </p>
        </Service>
        <Service
          icon={Mail}
          name="Email"
          description="Send invoices, proposals and reminders from your own address. The AI agents use it too."
          {...keyed("resend")}
          {...(canEmail && !find("resend") ? { state: "on" as const } : {})}
        >
          {find("resend")?.settings.from ? (
            <p className="text-muted-foreground break-words">Sending from {String(find("resend")?.settings.from)}.</p>
          ) : (
            canEmail && <p className="text-muted-foreground">Using the app's own address until you connect yours.</p>
          )}
        </Service>
        {signInWith.length > 0 && (
          <Service
            icon={UserRoundCheck}
            name="Google & Microsoft sign-in"
            description="Let people log in with their work account."
            state="on"
          >
            <p className="text-muted-foreground">On for {signInWith.join(" and ")}.</p>
          </Service>
        )}
      </section>
    </>
  );
}
