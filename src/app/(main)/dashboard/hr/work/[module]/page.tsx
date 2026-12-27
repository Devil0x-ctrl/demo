import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { findModule } from "@/lib/hr/work";

import { DonationsView } from "../_components/donations/donations-view";
import { ModuleView } from "../_components/module-view";

export async function generateMetadata({ params }: PageProps<"/dashboard/hr/work/[module]">): Promise<Metadata> {
  return { title: findModule((await params).module)?.title ?? "Not found" };
}

export default async function Page({ params }: PageProps<"/dashboard/hr/work/[module]">) {
  const { module } = await params;
  if (!findModule(module)) notFound();
  if (module === "donations") return <DonationsView />;
  return <ModuleView key={module} moduleId={module} />;
}
