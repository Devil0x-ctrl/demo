import Link from "next/link";

import type { Metadata } from "next";

import { AppLogo } from "@/components/app-logo";
import { ContactForm } from "@/components/contact-form";
import { LegalLinks } from "@/components/legal-links";
import { buttonVariants } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";
import { isContactTopic } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contact us",
  description: `Ask a question or get help. We reply within ${LEGAL.replyWithin}.`,
};

export default async function Page({ searchParams }: PageProps<"/contact">) {
  const { topic } = await searchParams;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <AppLogo className="size-5" />
          {APP_CONFIG.name}
        </Link>
        <Link prefetch={false} className={buttonVariants({ variant: "ghost" })} href="/auth/v2/login">
          Log in
        </Link>
      </header>
      <main className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">Contact us</h1>
          <p className="text-muted-foreground max-w-prose">
            Ask a question, report a problem or tell us about your company. We reply by email within {LEGAL.replyWithin}
            .
            {LEGAL.email && (
              <>
                {" "}
                You can also write to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
              </>
            )}
          </p>
        </div>
        <ContactForm topic={isContactTopic(topic) ? topic : "question"} />
      </main>
      <LegalLinks />
    </div>
  );
}
