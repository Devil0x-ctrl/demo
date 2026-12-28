"use client";

import type { ReactNode } from "react";

import { useRouter } from "next/navigation";

import { LegalLinks } from "@/components/legal-links";
import type { Portal } from "@/lib/hr/lettings/portal";

import { LandlordView } from "./landlord-view";
import { type Act, ActContext } from "./portal-act";
import { TenantView } from "./tenant-view";
import { TradeView } from "./trade-view";

const heading = (portal: Portal) => {
  if (portal.kind === "trade") return portal.repair.title;
  return portal.name ? `Hello, ${portal.name}` : "Hello";
};
const intro = (portal: Portal) => {
  if (portal.kind === "tenant") return portal.address;
  if (portal.kind === "landlord") return "Your properties, repairs and statements in one place.";
  return `A job from ${portal.business.name}${portal.name ? ` for ${portal.name}` : ""}`;
};

export function PortalPage({ portal, act, notice }: Readonly<{ portal: Portal; act: Act; notice?: ReactNode }>) {
  const { business } = portal;
  return (
    <ActContext value={act}>
      <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-10 px-4 py-6 sm:px-6 sm:py-10">
        {notice}
        <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <p className="font-semibold">{business.name}</p>
          <p className="flex flex-wrap gap-x-4 text-sm">
            {business.phone && (
              <a className="underline underline-offset-4" href={`tel:${business.phone}`}>
                {business.phone}
              </a>
            )}
            {business.email && (
              <a className="underline underline-offset-4" href={`mailto:${business.email}`}>
                Email us
              </a>
            )}
          </p>
        </header>
        <main className="flex flex-1 flex-col gap-10">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight text-balance break-words sm:text-4xl">
              {heading(portal)}
            </h1>
            <p className="text-muted-foreground text-lg">{intro(portal)}</p>
          </div>
          {portal.kind === "tenant" && <TenantView portal={portal} />}
          {portal.kind === "landlord" && <LandlordView portal={portal} />}
          {portal.kind === "trade" && <TradeView portal={portal} />}
        </main>
        <footer className="flex flex-col gap-3 border-t pt-6 text-sm">
          <p className="text-muted-foreground">
            This page is private to you. Please do not share the link. {business.name} decides how your information is
            used.
          </p>
          <LegalLinks />
        </footer>
      </div>
    </ActContext>
  );
}

/** The real page. Each press is saved by the server, then the page is read again. */
export function LivePortal({ portal, token }: Readonly<{ portal: Portal; token: string }>) {
  const router = useRouter();
  const act: Act = async (action, target, answer) => {
    try {
      const response = await fetch(`/api/portal/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, target, answer }),
      });
      if (!response.ok) {
        const reply = (await response.json().catch(() => null)) as { message?: string } | null;
        return reply?.message ?? "That could not be saved. Try again.";
      }
      router.refresh();
      return null;
    } catch {
      return "Check your connection and try again.";
    }
  };
  return <PortalPage portal={portal} act={act} />;
}
