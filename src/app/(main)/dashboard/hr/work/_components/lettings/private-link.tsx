"use client";

import { useState } from "react";

import { Copy, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import type { PortalKind } from "@/lib/hr/lettings/portal";

import { useHr } from "../../../_components/hr-provider";
import { ConfirmButton } from "../../../_components/record-dialog";
import { usePrivateLink, useSwitchOffLink } from "./use-record-links";

const PAGES: Record<PortalKind, { title: string; description: string }> = {
  tenant: {
    title: "Tenant's own page",
    description: "They can report repairs with photos, message you, and see their visits, rent and safety dates.",
  },
  landlord: {
    title: "Landlord's own page",
    description: "They can approve quotes, follow repairs, and see their homes and statements.",
  },
  trade: {
    title: "Tradesperson's job page",
    description:
      "They can see the job and photos, send a price, book the visit and mark it done. It covers this job only.",
  },
};

/** A private page for someone without a login. */
export function PrivateLinkCard({ kind, id, name }: Readonly<{ kind: PortalKind; id: string; name?: string }>) {
  const { workspace } = useHr();
  const isLive = workspace.mode === "live";
  const makeLink = usePrivateLink();
  const switchOff = useSwitchOffLink();
  const [isBusy, setIsBusy] = useState(false);
  const { title, description } = PAGES[kind];

  const copy = async () => {
    setIsBusy(true);
    const link = await makeLink(kind, id);
    setIsBusy(false);
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.add({
        type: "success",
        title: "Link copied",
        description: `Send it to ${name ?? "them"} only. Anyone with the link can open the page.`,
      });
    } catch {
      toast.add({ type: "error", title: "Copy it by hand", description: link });
    }
  };
  const open = async () => {
    // In the demo the page shares this browser's records, so it opens in the same tab.
    if (!isLive) {
      const link = await makeLink(kind, id);
      if (link) window.location.assign(link);
      return;
    }
    // Opened before waiting, because browsers block windows that appear later.
    const tab = window.open("", "_blank");
    const link = await makeLink(kind, id);
    if (tab && link) {
      tab.opener = null;
      tab.location.replace(link);
    } else tab?.close();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {name && <CardContent>For {name}. No password is needed.</CardContent>}
      <CardFooter className="flex-wrap gap-2">
        <Button disabled={isBusy} onClick={() => void copy()}>
          <Copy data-icon="inline-start" />
          Copy private link
        </Button>
        <Button variant="outline" onClick={() => void open()}>
          <ExternalLink data-icon="inline-start" />
          {isLive ? "Open it" : "See what they see"}
        </Button>
        {isLive && (
          <ConfirmButton
            label="Switch off"
            title="Switch this link off?"
            description="It stops working straight away. You can make a new one at any time."
            confirmLabel="Switch off"
            onConfirm={async () => {
              if (await switchOff(id)) toast.add({ type: "success", title: "Link switched off" });
            }}
          />
        )}
      </CardFooter>
    </Card>
  );
}
