"use client";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader } from "../../_components/page-kit";
import { ActivityLogs } from "./activity-logs";
import { AgentRules } from "./agent-rules";
import { AiConnection } from "./ai-connection";
import { DownloadRules } from "./download-rules";
import { Protections } from "./protections";
import { RoleRules } from "./role-rules";
import { TryRoles } from "./try-roles";

export function AiSettingsView() {
  const { workspace, can } = useHr();
  if (!can.connect) {
    return <EmptyState title="This page is for owners and IT" description="Ask an owner if you need a change here." />;
  }
  return (
    <>
      <PageHeader
        section="Company / AI & security"
        title="AI & security"
        description="Connect your own AI, choose what the agents and each role may do, and see what the app blocks for you."
      />
      <AiConnection />
      <AgentRules />
      <RoleRules />
      {workspace.mode === "demo" && <TryRoles />}
      <Protections />
      <DownloadRules />
      {workspace.mode === "live" && <ActivityLogs />}
    </>
  );
}
