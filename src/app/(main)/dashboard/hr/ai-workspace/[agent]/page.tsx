import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { AGENTS, isAgentId } from "@/lib/hr/ai/agents";

import { AgentPage } from "../../_components/agent-page";

export async function generateMetadata({ params }: PageProps<"/dashboard/hr/ai-workspace/[agent]">): Promise<Metadata> {
  const { agent } = await params;
  return { title: isAgentId(agent) ? AGENTS[agent].title : "Not found" };
}

export default async function Page({ params }: PageProps<"/dashboard/hr/ai-workspace/[agent]">) {
  const { agent } = await params;
  if (!isAgentId(agent)) notFound();
  return <AgentPage key={agent} agent={agent} />;
}
