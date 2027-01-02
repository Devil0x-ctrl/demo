import type { Metadata } from "next";

import { isContactTopic } from "@/lib/contact";

import { HelpView } from "./_components/help-view";

export const metadata: Metadata = { title: "Help & contact" };

export default async function Page({ searchParams }: PageProps<"/dashboard/hr/help">) {
  const { topic } = await searchParams;
  return <HelpView topic={isContactTopic(topic) ? topic : undefined} />;
}
