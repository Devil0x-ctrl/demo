import Link from "next/link";

import type { Metadata } from "next";

import { AppLogo } from "@/components/app-logo";
import { LegalLinks } from "@/components/legal-links";
import { buttonVariants } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/app-config";
import { findIndustry, INDUSTRIES } from "@/lib/hr/industries";

import { DemoStart } from "./_components/demo-start";

export const metadata: Metadata = {
  title: "Try the live demo",
  description: "See the app as the CEO, HR, a manager, payroll, legal, IT or an employee. No login needed.",
};

export default async function Page({ searchParams }: PageProps<"/demo">) {
  const { business } = await searchParams;
  const chosen = findIndustry(typeof business === "string" ? business : null) ?? INDUSTRIES[0];
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-2 font-semibold">
          <AppLogo className="size-5" />
          {APP_CONFIG.name}
        </span>
        <Link prefetch={false} className={buttonVariants({ variant: "ghost" })} href="/auth/v2/login">
          Log in
        </Link>
      </header>
      <main className="flex flex-col gap-8">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">See the app as anyone in the company</h1>
          <p className="text-muted-foreground">
            Everyone gets a different app, because everyone is allowed to see different things. Pick a person, try a few
            jobs, then switch and see the same work from the other side. No login needed, and every record is made up.
          </p>
        </div>
        <DemoStart business={chosen.value} />
      </main>
      <LegalLinks />
    </div>
  );
}
