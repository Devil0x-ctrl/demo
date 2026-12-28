import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { readDemoToken } from "@/lib/hr/lettings/demo-portal";
import type { Portal } from "@/lib/hr/lettings/portal";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { DemoPortal } from "./_components/demo-portal";
import { LivePortal } from "./_components/portal-view";

export const metadata: Metadata = {
  title: "Your page",
  description: "Repairs, visits and statements from your letting agent.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Opened by tenants, landlords and tradespeople without an account. The long random link is the key. */
export default async function PortalRoute({ params }: PageProps<"/home/[token]">) {
  const { token } = await params;
  const demo = readDemoToken(token);
  if (demo) return <DemoPortal link={demo} />;
  if (!isSupabaseConfigured() || !/^[0-9a-f]{64}$/.test(token)) notFound();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_portal", { token });
  if (error) throw new Error("This page could not be loaded.");
  if (!data) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6">
        <h1 className="text-2xl font-semibold">This link has stopped working</h1>
        <p>It may have run out or been replaced. Ask your letting agent for a new one.</p>
      </main>
    );
  }
  return <LivePortal portal={data as Portal} token={token} />;
}
