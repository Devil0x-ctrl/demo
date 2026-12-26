"use client";

import { useState } from "react";

import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Cloud,
  CreditCard,
  Database,
  FileSpreadsheet,
  Link2,
  Mail,
  MessageSquare,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Integration = {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: typeof Cloud;
  state: "Available" | "Planned" | "Connected";
  detail: string;
};
const initial: Integration[] = [
  {
    id: "supabase",
    name: "Supabase",
    category: "Database & authentication",
    description: "Organisation data, sign-in, row-level security and file storage.",
    icon: Database,
    state: "Available",
    detail: "Backend foundation — requires project URL, publishable key, Auth setup and tested RLS.",
  },
  {
    id: "xero",
    name: "Xero",
    category: "Payroll & accounting",
    description: "Prepare approved payroll inputs and accounting exports.",
    icon: CreditCard,
    state: "Planned",
    detail: "No payroll or accounting connection is active.",
  },
  {
    id: "sage",
    name: "Sage",
    category: "Payroll & accounting",
    description: "Connect payroll and finance workflows where supported.",
    icon: FileSpreadsheet,
    state: "Planned",
    detail: "Provider API access and mapping will be required.",
  },
  {
    id: "google",
    name: "Google Workspace",
    category: "Productivity",
    description: "Calendar, email and employee directory workflows.",
    icon: Mail,
    state: "Available",
    detail: "OAuth application and scopes need to be configured.",
  },
  {
    id: "microsoft",
    name: "Microsoft 365",
    category: "Productivity",
    description: "Microsoft Entra ID, Outlook and Teams workflows.",
    icon: Users,
    state: "Available",
    detail: "Tenant consent and Graph permissions need to be configured.",
  },
  {
    id: "slack",
    name: "Slack",
    category: "Communication",
    description: "Send approved HR reminders and workflow notifications.",
    icon: MessageSquare,
    state: "Planned",
    detail: "No Slack workspace is connected.",
  },
  {
    id: "zapier",
    name: "Zapier",
    category: "Automation",
    description: "Trigger approved workflows across external business tools.",
    icon: Workflow,
    state: "Planned",
    detail: "Webhook and event permissions need to be configured.",
  },
  {
    id: "hmrc",
    name: "HMRC services",
    category: "UK compliance",
    description: "Payroll reporting and tax workflows through supported routes.",
    icon: ShieldCheck,
    state: "Planned",
    detail: "No HMRC connection or RTI submission capability is active.",
  },
];
export function IntegrationsView({ databaseConnected }: { databaseConnected: boolean }) {
  const [items] = useState(() =>
    initial.map((item) =>
      item.id === "supabase" && databaseConnected
        ? { ...item, state: "Connected" as const, detail: "Login, HR records and private files are connected." }
        : item,
    ),
  );
  const [selected, setSelected] = useState("All");
  const [notice, setNotice] = useState("");
  const categories = [
    "All",
    "Database & authentication",
    "Payroll & accounting",
    "Productivity",
    "Communication",
    "Automation",
    "UK compliance",
  ];
  const filtered = items.filter((x) => selected === "All" || x.category === selected);
  const change = (id: string) => {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    if (item.state === "Planned") {
      setNotice(item.name + " is on the integration roadmap. No connection was made.");
      return;
    }
    setNotice(
      "Setup for " +
        item.name +
        " is not yet configured. Add provider credentials and OAuth/API handling before enabling it.",
    );
  };
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Administration / Connected services</p>
          <h1 className="mt-1 text-3xl font-semibold">Integrations</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Bring HR, payroll, identity, communication and productivity tools together. Choose a provider to view its
            setup requirements.
          </p>
        </div>
        <Badge variant="outline">
          <Activity className="mr-1 size-3" />
          Integration hub
        </Badge>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Listed providers</p>
            <p className="mt-1 text-2xl font-semibold">{items.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Setup available</p>
            <p className="mt-1 text-2xl font-semibold">{items.filter((x) => x.state === "Available").length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Live connections</p>
            <p className="mt-1 text-2xl font-semibold">{items.filter((x) => x.state === "Connected").length}</p>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <Button key={c} size="sm" variant={selected === c ? "default" : "outline"} onClick={() => setSelected(c)}>
            {c}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => (
          <Card key={item.id} className="flex flex-col">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-muted">
                  <item.icon className="size-5" />
                </div>
                <Badge variant={item.state === "Connected" ? "secondary" : "outline"}>{item.state}</Badge>
              </div>
              <CardTitle className="mt-3">{item.name}</CardTitle>
              <p className="text-xs text-muted-foreground">{item.category}</p>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              <p className="text-sm text-muted-foreground">{item.description}</p>
              <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">{item.detail}</div>
              <div className="mt-auto">
                <Button className="w-full" variant="outline" onClick={() => change(item.id)}>
                  {item.state === "Connected" ? "Manage connection" : "View setup"}
                  <ArrowUpRight className="ml-2 size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {notice && (
        <p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cloud className="size-5" />
            Integration security checklist
          </CardTitle>
          <p className="text-sm text-muted-foreground">Before connecting any provider in a live organisation.</p>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="flex gap-2 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            OAuth 2.0 or provider-supported secure authentication
          </div>
          <div className="flex gap-2 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            Least-privilege scopes and clear consent
          </div>
          <div className="flex gap-2 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            Secrets stored server-side, never in browser code
          </div>
          <div className="flex gap-2 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            Sync logs, retries, audit trail and disconnect controls
          </div>
          <div className="flex gap-2 text-sm">
            <Circle className="mt-0.5 size-4 shrink-0" />
            Data-processing terms and retention reviewed
          </div>
          <div className="flex gap-2 text-sm">
            <Circle className="mt-0.5 size-4 shrink-0" />
            Test tenant and sandbox verified before live sync
          </div>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        This is an integration catalogue, not a set of active connections. No credentials are requested or stored here,
        and clicking a setup button does not authorise an external service.
      </p>
    </div>
  );
}
