import type { ReactNode } from "react";

import Link from "next/link";

import { AppLogo } from "@/components/app-logo";
import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";
import { formatDate } from "@/lib/hr/format";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** How to reach whoever runs the app. Details that are not confirmed yet are left out. */
export function ContactDetails() {
  const { brand, legalName, address, email, icoNumber, contactUrl } = LEGAL;
  return (
    <>
      <p>
        {APP_CONFIG.name} is run by {legalName ?? brand}. You can reach us
        {email && (
          <>
            {" at "}
            <a href={`mailto:${email}`}>{email}</a> or
          </>
        )}{" "}
        through our <Link href={contactUrl}>contact page</Link>.
      </p>
      {address && <p>Write to us at {address}.</p>}
      {icoNumber && <p>Our Information Commissioner's Office registration number is {icoNumber}.</p>}
    </>
  );
}

export function LegalPage({
  title,
  summary,
  sections,
  other,
}: Readonly<{ title: string; summary: string; sections: LegalSection[]; other: { label: string; href: string } }>) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link prefetch={false} href="/auth/v2/login" className="flex items-center gap-2 font-semibold">
          <AppLogo className="size-5" />
          {APP_CONFIG.name}
        </Link>
        <Link prefetch={false} href={other.href} className="text-sm underline underline-offset-4">
          {other.label}
        </Link>
      </header>
      <main className="flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground max-w-[65ch] text-base leading-relaxed">{summary}</p>
          <p className="text-muted-foreground text-sm">
            Last updated {formatDate(LEGAL.updated, { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <nav aria-label="On this page" className="print:hidden">
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a className="underline underline-offset-4" href={`#${section.id}`}>
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="flex max-w-[70ch] scroll-mt-6 flex-col gap-3 text-base leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5"
          >
            <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
            {section.body}
          </section>
        ))}
      </main>
    </div>
  );
}
