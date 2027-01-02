"use client";

import Link from "next/link";

import { ContactForm } from "@/components/contact-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LEGAL } from "@/config/legal";
import type { ContactTopic } from "@/lib/contact";

import { useHr } from "../../_components/hr-provider";
import { PageHeader } from "../../_components/page-kit";

const LINK = "font-medium underline underline-offset-4";

export function HelpView({ topic }: Readonly<{ topic?: ContactTopic }>) {
  const { workspace } = useHr();
  const isLive = workspace.mode === "live";
  return (
    <>
      <PageHeader
        section="Company / Help"
        title="Help & contact"
        description={`Write to us from here. We reply by email within ${LEGAL.replyWithin}.`}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Send us a message</CardTitle>
            <CardDescription>
              {isLive
                ? "We can see your message, but not your company's records."
                : "This sends a real message to us, even from the demo."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ContactForm
              topic={topic}
              name={isLive ? workspace.user.name : ""}
              email={isLive ? workspace.user.email : ""}
              company={isLive ? workspace.organisation.name : ""}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quicker answers</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            <p>Every page has “How does this page work?” near the top. It explains that page in a few lines.</p>
            <p>
              Ask your own HR team about your job, pay or leave on the{" "}
              <Link className={LINK} href="/dashboard/hr/work/help_cases">
                HR help desk
              </Link>
              . We cannot change your company's records for you.
            </p>
            <p>
              For a question about the law, Acas gives free advice.{" "}
              <a className={LINK} href="https://www.acas.org.uk/contact" target="_blank" rel="noreferrer">
                Contact Acas
              </a>
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
