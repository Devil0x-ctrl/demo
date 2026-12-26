import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { findModule } from "@/lib/hr/work";

import { RecordView } from "../../_components/record-view";

export async function generateMetadata({ params }: PageProps<"/dashboard/hr/work/[module]/[id]">): Promise<Metadata> {
  return { title: findModule((await params).module)?.title ?? "Not found" };
}

export default async function Page({ params }: PageProps<"/dashboard/hr/work/[module]/[id]">) {
  const { module, id } = await params;
  if (!findModule(module)) notFound();
  return <RecordView key={id} moduleId={module} id={id} />;
}
