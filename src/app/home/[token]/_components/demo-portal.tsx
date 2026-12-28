"use client";

import { useCallback, useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { actInDemo, openDemoPortal } from "@/lib/hr/lettings/demo-portal";
import type { Portal, PortalLink } from "@/lib/hr/lettings/portal";

import type { Act } from "./portal-act";
import { PortalPage } from "./portal-view";

const WHO = { tenant: "a tenant", landlord: "a landlord", trade: "a tradesperson" };

/** The same page over the visitor's own sample records. Nothing is sent anywhere. */
export function DemoPortal({ link }: Readonly<{ link: PortalLink }>) {
  const [portal, setPortal] = useState<Portal | null | undefined>(undefined);
  const load = useCallback(async () => setPortal(await openDemoPortal(link)), [link]);

  useEffect(() => {
    void load();
  }, [load]);

  if (portal === undefined) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6" aria-busy="true">
        <span className="sr-only">Loading</span>
        <Skeleton className="h-12" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  // A full page load, so the app reads what was changed here.
  const back = (
    <a className={buttonVariants({ size: "sm" })} href="/dashboard/hr/lettings">
      Back to the app
    </a>
  );
  if (!portal) {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-4 p-6 pt-24">
        <h1 className="text-2xl font-semibold">This sample has gone</h1>
        <p>The demo may have been started again. Go back and open the link once more.</p>
        {back}
      </main>
    );
  }
  const act: Act = async (action, target, answer) => {
    try {
      await actInDemo(link, action, target, answer);
      await load();
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "That could not be saved.";
    }
  };
  return (
    <PortalPage
      portal={portal}
      act={act}
      notice={
        <aside className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm">
          <span>
            <span className="block font-medium">Demo: this is what {WHO[link.kind]} sees</span>
            Everything is made up and stays in your browser.
          </span>
          {back}
        </aside>
      }
    />
  );
}
