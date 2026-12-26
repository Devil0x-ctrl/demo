"use client";

import { useCallback, useEffect, useState } from "react";

import { CalendarSync, Copy } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "./hr-provider";
import { ConfirmButton } from "./record-dialog";

const FEEDS = {
  mine: { title: "My shifts and leave", description: "Your published shifts and approved leave." },
  team_leave: { title: "Team leave", description: "Who is off, for the people you manage." },
} as const;
type FeedKind = keyof typeof FEEDS;

function Feeds() {
  const { workspace, can } = useHr();
  const [active, setActive] = useState<FeedKind[]>([]);
  const [link, setLink] = useState<{ kind: FeedKind; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const organisationId = workspace.organisation.id;

  const load = useCallback(async () => {
    const { data } = await createSupabaseBrowserClient()
      .from("calendar_feeds")
      .select("kind")
      .eq("organisation_id", organisationId);
    setActive((data ?? []).map((row) => row.kind as FeedKind));
  }, [organisationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (kind: FeedKind) => {
    setBusy(true);
    const { data, error } = await createSupabaseBrowserClient().rpc("create_calendar_feed", {
      target_org: organisationId,
      feed_kind: kind,
    });
    setBusy(false);
    if (error || typeof data !== "string") {
      toast.add({ type: "error", title: "Link not created", description: "Try again in a moment." });
      return;
    }
    setLink({ kind, url: `${window.location.origin}/api/calendar/${data}.ics` });
    await load();
  };

  const remove = async (kind: FeedKind) => {
    const { error } = await createSupabaseBrowserClient()
      .from("calendar_feeds")
      .delete()
      .eq("organisation_id", organisationId)
      .eq("kind", kind);
    if (error) toast.add({ type: "error", title: "Link not switched off", description: "Try again in a moment." });
    else {
      setLink(null);
      toast.add({ type: "success", title: "Link switched off" });
    }
    await load();
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {(can.review ? (["mine", "team_leave"] as const) : (["mine"] as const)).map((kind) => (
        <div key={kind} className="flex flex-col gap-2 rounded-lg border p-3">
          <p className="font-medium">{FEEDS[kind].title}</p>
          <p className="text-muted-foreground text-sm">{FEEDS[kind].description}</p>
          <div className="flex flex-wrap gap-2">
            {active.includes(kind) ? (
              <>
                <ConfirmButton
                  label="Make a new link"
                  title="Make a new link?"
                  description="The old link stops working straight away."
                  confirmLabel="Make a new link"
                  onConfirm={() => create(kind)}
                />
                <ConfirmButton
                  label="Switch off"
                  title="Switch this link off?"
                  description="Calendars using it will stop updating."
                  confirmLabel="Switch off"
                  onConfirm={() => remove(kind)}
                />
              </>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => void create(kind)}>
                Create link
              </Button>
            )}
          </div>
          {link?.kind === kind && (
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={link.url}
                  aria-label="Calendar link"
                  onFocus={(event) => event.target.select()}
                />
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Copy link"
                  onClick={() =>
                    void navigator.clipboard.writeText(link.url).then(
                      () => toast.add({ type: "success", title: "Link copied" }),
                      () =>
                        toast.add({
                          type: "error",
                          title: "Copy it by hand",
                          description: "Your browser blocked copying.",
                        }),
                    )
                  }
                >
                  <Copy />
                </Button>
              </div>
              <p className="text-muted-foreground text-xs">
                Copy it now. It is shown once, and anyone who has it can see this calendar.
              </p>
            </div>
          )}
        </div>
      ))}
      <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-5 text-sm">
        <li>Google Calendar: Other calendars, then From URL.</li>
        <li>Outlook: Add calendar, then Subscribe from web.</li>
        <li>iPhone: Settings, Calendar accounts, then Add subscribed calendar.</li>
      </ul>
    </div>
  );
}

/** A private link that keeps someone's own calendar app up to date. */
export function CalendarLinkButton() {
  const { workspace } = useHr();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <CalendarSync data-icon="inline-start" />
        Add to my calendar
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add to your calendar</DialogTitle>
          <DialogDescription>Works with Google, Outlook and Apple. Changes here appear there too.</DialogDescription>
        </DialogHeader>
        {workspace.mode === "live" ? (
          <Feeds />
        ) : (
          <Alert>
            <CalendarSync />
            <AlertTitle>This needs your database</AlertTitle>
            <AlertDescription>
              The sample workspace only lives in this browser, so a calendar app cannot reach it.
            </AlertDescription>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  );
}
