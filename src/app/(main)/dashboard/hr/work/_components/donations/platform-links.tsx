"use client";

import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";

import { Copy, Link2, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { addResults, type ImportResult, NO_RESULT } from "@/lib/hr/donations/merge";
import { type ClaimedBy, type LinkedKind, PLATFORMS, platformName } from "@/lib/hr/donations/platforms";
import { formatDate } from "@/lib/hr/format";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { ApiKeyInput } from "../../../_components/api-key-field";
import { callApi } from "../../../_components/call-api";
import { EncryptionNotice } from "../../../_components/encryption-notice";
import { useHr } from "../../../_components/hr-provider";
import { ConfirmButton } from "../../../_components/record-dialog";
import { ClaimChoice } from "./import-dialog";

const ACCOUNTS: Record<LinkedKind, { name: string; description: string; steps: string[] }> = {
  donorbox: {
    name: "Donorbox",
    description: "Brings in every gift, donor and Gift Aid answer.",
    steps: [
      "Check your Donorbox plan includes the API. It is a paid extra on some plans.",
      "In Donorbox, open your account's API page and create a key.",
      "Paste it here with the email you log in to Donorbox with.",
    ],
  },
  stripe: {
    name: "Stripe",
    description: "Brings in every successful card payment in pounds. Best for an account used only for donations.",
    steps: [
      "In Stripe, open Developers, then API keys, and choose Create restricted key.",
      "Give it Read access to Charges and Balance transactions. Leave everything else on None.",
      "Copy the key. It starts with rk_live_.",
    ],
  },
};
const HOUR = 3_600_000;

function ConnectAccount({
  kind,
  isLinked,
  onLinked,
}: Readonly<{ kind: LinkedKind; isLinked: boolean; onLinked: () => Promise<void> }>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [login, setLogin] = useState("");
  const [secret, setSecret] = useState("");
  const [claimedBy, setClaimedBy] = useState<ClaimedBy | null>(kind === "stripe" ? "us" : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { name, steps } = ACCOUNTS[kind];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!claimedBy) return setError("Choose who claims the Gift Aid.");
    setBusy(true);
    setError(null);
    const body = { kind, secret: secret.trim(), claimedBy, ...(kind === "donorbox" ? { login: login.trim() } : {}) };
    const result = await callApi("/api/hr/donations/connect", "POST", body);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setSecret("");
    setOpen(false);
    toast.add({ type: "success", title: `${name} linked` });
    await onLinked();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setSecret("");
        setError(null);
      }}
    >
      <DialogTrigger render={<Button size="sm" variant={isLinked ? "ghost" : "default"} />}>
        {isLinked ? "Replace key" : "Link account"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Link {name}</DialogTitle>
          <DialogDescription>We try the key before saving it, and it is stored locked.</DialogDescription>
        </DialogHeader>
        <form className="flex min-w-0 flex-col gap-4" onSubmit={(event) => void submit(event)}>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {kind === "donorbox" && (
            <Field>
              <FieldLabel htmlFor={`${id}-login`}>Donorbox login email</FieldLabel>
              <Input
                id={`${id}-login`}
                type="email"
                required
                autoComplete="off"
                value={login}
                onChange={(event) => setLogin(event.target.value)}
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor={`${id}-key`}>API key</FieldLabel>
            <ApiKeyInput
              id={`${id}-key`}
              required
              minLength={10}
              maxLength={300}
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
            />
          </Field>
          {kind === "donorbox" && <ClaimChoice value={claimedBy} onChange={setClaimedBy} />}
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Test and link
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface DonationLink {
  id: string;
  platform: string;
  received_count: number;
  last_received_at: string | null;
}

/** Private addresses that Zapier, or a platform's own webhooks, can send each gift to. */
function ReceivingLinks({ links, onChanged }: Readonly<{ links: DonationLink[]; onChanged: () => Promise<void> }>) {
  const id = useId();
  const { workspace } = useHr();
  const [platform, setPlatform] = useState("");
  const [claimedBy, setClaimedBy] = useState<ClaimedBy | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const exists = links.some((link) => link.platform === platform);

  const create = async () => {
    setBusy(true);
    const { data, error } = await createSupabaseBrowserClient().rpc("create_donation_link", {
      target_org: workspace.organisation.id,
      target_platform: platform,
      claimed_by: claimedBy,
    });
    setBusy(false);
    if (error || typeof data !== "string") {
      toast.add({ type: "error", title: "Link not created", description: "Try again in a moment." });
      return;
    }
    setUrl(`${window.location.origin}/api/donations/${data}`);
    await onChanged();
  };
  const remove = async (link: DonationLink) => {
    const { error } = await createSupabaseBrowserClient().from("donation_links").delete().eq("id", link.id);
    toast.add(
      error
        ? { type: "error", title: "Link not switched off", description: "Try again in a moment." }
        : { type: "success", title: "Link switched off" },
    );
    await onChanged();
  };
  const copy = () =>
    url &&
    void navigator.clipboard.writeText(url).then(
      () => toast.add({ type: "success", title: "Link copied" }),
      () => toast.add({ type: "error", title: "Copy it by hand", description: "Your browser blocked copying." }),
    );

  return (
    <>
      {links.map((link) => (
        <div key={link.id} className="flex flex-wrap items-center justify-between gap-2">
          <p>
            {platformName(link.platform)}
            <span className="text-muted-foreground">
              {" "}
              · {link.received_count} received
              {link.last_received_at && `, last on ${formatDate(link.last_received_at.slice(0, 10))}`}
            </span>
          </p>
          <ConfirmButton
            label="Switch off"
            title="Switch this link off?"
            description="Gifts sent to it will no longer arrive. Donations already here stay."
            confirmLabel="Switch off"
            onConfirm={() => remove(link)}
          />
        </div>
      ))}
      <Dialog
        onOpenChange={() => {
          setUrl(null);
          setPlatform("");
          setClaimedBy(null);
        }}
      >
        <DialogTrigger render={<Button size="sm" className="w-fit" />}>
          <Link2 data-icon="inline-start" />
          Create a link
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a receiving link</DialogTitle>
            <DialogDescription>Each gift sent to it appears here straight away.</DialogDescription>
          </DialogHeader>
          {url ? (
            <div className="flex min-w-0 flex-col gap-3 text-sm">
              <div className="flex gap-2">
                <Input readOnly value={url} aria-label="Receiving link" onFocus={(event) => event.target.select()} />
                <Button variant="outline" size="icon" aria-label="Copy link" onClick={copy}>
                  <Copy />
                </Button>
              </div>
              <p className="text-muted-foreground">
                Copy it now. It is shown once. Keep it private, because anyone who has it can add donations.
              </p>
              <ol className="flex list-decimal flex-col gap-1 pl-5">
                <li>In Zapier, choose your platform's new donation as the trigger.</li>
                <li>Add Webhooks by Zapier, choose POST, and paste the link as the URL. Use JSON.</li>
                <li>Add these names and match each to your platform: id, amount, date, name, email, gift_aid.</li>
              </ol>
              <p className="text-muted-foreground">
                Always send the id. It is how a gift sent twice is only counted once. You can also send address,
                postcode, campaign, fee, frequency and currency.
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-4">
              <Field>
                <FieldLabel htmlFor={`${id}-platform`}>Which platform will use it?</FieldLabel>
                <NativeSelect
                  id={`${id}-platform`}
                  value={platform}
                  onChange={(event) => setPlatform(event.target.value)}
                >
                  <NativeSelectOption value="">Choose</NativeSelectOption>
                  {PLATFORMS.map((option) => (
                    <NativeSelectOption key={option.id} value={option.id}>
                      {option.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <ClaimChoice value={claimedBy} onChange={setClaimedBy} />
              {exists && <p className="text-sm">This platform already has a link. The old one will stop working.</p>}
              <DialogFooter>
                <Button disabled={!platform || !claimedBy || busy} onClick={() => void create()}>
                  {busy && <Spinner data-icon="inline-start" />}
                  Create link
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function describe({ added, updated }: ImportResult, name: string): string {
  if (added > 0) return `${added} new from ${name}`;
  return updated > 0 ? `${updated} updated from ${name}` : "No new donations";
}

interface SyncPage extends ImportResult {
  skipped: number;
  next: string | null;
}

export function PlatformLinks() {
  const { workspace, data, can, reload, remove } = useHr();
  const isLive = workspace.mode === "live";
  const [links, setLinks] = useState<DonationLink[]>([]);
  const [needsUpdate, setNeedsUpdate] = useState(false);
  const [canStore, setCanStore] = useState(true);
  const [syncing, setSyncing] = useState<LinkedKind | null>(null);
  const organisationId = workspace.organisation.id;
  const accounts = Object.keys(ACCOUNTS) as LinkedKind[];
  const find = (kind: LinkedKind) => data.integrations.find((row) => row.kind === kind);

  const loadLinks = useCallback(async () => {
    const { data: rows, error } = await createSupabaseBrowserClient()
      .from("donation_links")
      .select("id, platform, received_count, last_received_at")
      .eq("organisation_id", organisationId)
      .order("created_at");
    setNeedsUpdate(Boolean(error && ["PGRST205", "42P01"].includes(error.code)));
    setLinks((rows as DonationLink[] | null) ?? []);
  }, [organisationId]);

  useEffect(() => {
    if (!isLive) return;
    void loadLinks();
    if (can.connect) {
      void callApi<{ canStore: boolean }>("/api/hr/ai", "GET").then((result) => {
        if (result.ok) setCanStore(result.data.canStore);
      });
    }
  }, [isLive, can.connect, loadLinks]);

  const sync = async (kind: LinkedKind, quietly = false) => {
    setSyncing(kind);
    let total: ImportResult = NO_RESULT;
    let cursor: string | null = null;
    let problem: string | null = null;
    do {
      const result: Awaited<ReturnType<typeof callApi<SyncPage>>> = await callApi<SyncPage>(
        "/api/hr/donations/sync",
        "POST",
        { kind, cursor },
      );
      if (!result.ok) {
        problem = result.message;
        break;
      }
      total = addResults(total, result.data);
      cursor = result.data.next;
    } while (cursor);
    setSyncing(null);
    if (total.added + total.updated > 0 || !quietly) await reload();
    if (problem) toast.add({ type: "error", title: `${ACCOUNTS[kind].name} not updated`, description: problem });
    else if (!quietly || total.added + total.updated > 0) {
      toast.add({
        type: "success",
        title: describe(total, ACCOUNTS[kind].name),
      });
    }
  };

  // Opening the page brings in anything new, at most once an hour for each account.
  const tried = useRef(new Set<LinkedKind>());
  useEffect(() => {
    if (!isLive || !can.manageWork || syncing) return;
    const due = accounts.find((kind) => {
      const saved = find(kind);
      const last = Date.parse(String(saved?.settings.last_sync ?? "1970-01-01"));
      return saved && !tried.current.has(kind) && Date.now() - last > HOUR;
    });
    if (!due) return;
    tried.current.add(due);
    void sync(due, true);
  });

  return (
    <section aria-label="Donation platforms" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Link your platforms</h2>
        <p className="text-muted-foreground text-sm">
          Link an account, send gifts in with Zapier, or import a file from any platform.
        </p>
      </div>
      {!isLive && (
        <Alert>
          <Link2 />
          <AlertTitle>Linking works in your own workspace</AlertTitle>
          <AlertDescription>
            The demo has no real accounts. You can still import a file here to see how it works.
          </AlertDescription>
        </Alert>
      )}
      {needsUpdate && (
        <Alert>
          <Link2 />
          <AlertTitle>Your database needs one update first</AlertTitle>
          <AlertDescription>
            Run the donations update file in Supabase, in the SQL Editor. Until then, donations can only be added by
            hand.
          </AlertDescription>
        </Alert>
      )}
      {isLive && can.connect && !canStore && <EncryptionNotice />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {accounts.map((kind) => {
          const saved = find(kind);
          const { name, description } = ACCOUNTS[kind];
          const last = saved?.settings.last_sync;
          return (
            <Card key={kind}>
              <CardHeader>
                <CardTitle>{name}</CardTitle>
                <CardDescription>{description}</CardDescription>
                <CardAction>
                  <Badge variant={saved ? "secondary" : "outline"}>{saved ? "Linked" : "Not linked"}</Badge>
                </CardAction>
              </CardHeader>
              {saved && (
                <CardContent className="text-muted-foreground flex-1 text-sm">
                  {syncing === kind
                    ? "Bringing in donations…"
                    : last
                      ? `Last checked ${new Date(String(last)).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" })}.`
                      : "Not checked yet."}
                </CardContent>
              )}
              {isLive && !needsUpdate && (saved || can.connect) && (
                <CardFooter className="mt-auto flex-wrap gap-2">
                  {saved && can.manageWork && (
                    <Button size="sm" disabled={syncing !== null} onClick={() => void sync(kind)}>
                      {syncing === kind ? <Spinner data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}
                      Check now
                    </Button>
                  )}
                  {can.connect && canStore && (
                    <ConnectAccount kind={kind} isLinked={Boolean(saved)} onLinked={reload} />
                  )}
                  {can.connect && saved && (
                    <ConfirmButton
                      label="Unlink"
                      title={`Unlink ${name}?`}
                      description="Its saved key is deleted. Donations already here stay."
                      confirmLabel="Unlink"
                      onConfirm={() => remove("integrations", saved.id, `${name} unlinked`)}
                    />
                  )}
                </CardFooter>
              )}
            </Card>
          );
        })}
        <Card>
          <CardHeader>
            <CardTitle>Zapier & webhooks</CardTitle>
            <CardDescription>
              For GoFundMe Pro, PayPal and other platforms that work with Zapier. Each gift is sent here for you.
            </CardDescription>
            <CardAction>
              <Badge variant={links.length > 0 ? "secondary" : "outline"}>
                {links.length > 0 ? `${links.length} on` : "Not linked"}
              </Badge>
            </CardAction>
          </CardHeader>
          {isLive && !needsUpdate && can.connect && (
            <CardContent className="flex flex-1 flex-col gap-3 text-sm">
              <ReceivingLinks links={links} onChanged={loadLinks} />
            </CardContent>
          )}
        </Card>
      </div>
      {isLive && !can.connect && (
        <p className="text-muted-foreground text-sm">Owners, administrators and IT can link platforms.</p>
      )}
    </section>
  );
}
