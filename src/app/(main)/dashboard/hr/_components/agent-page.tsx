"use client";

import { AGENTS, type AgentId } from "@/lib/hr/ai/agents";

import { HrChat } from "./hr-chat";
import { useHr } from "./hr-provider";
import { EmptyState, PageHeader } from "./page-kit";

export function AgentPage({ agent }: Readonly<{ agent: AgentId }>) {
  const { can } = useHr();
  const { title, intro, needs } = AGENTS[agent];
  if (needs && !can[needs]) {
    return <EmptyState title="This helper is private" description="Ask an administrator if you need access." />;
  }
  return (
    <>
      <PageHeader section="AI helpers" title={title} description={intro} />
      <HrChat agent={agent} />
    </>
  );
}
