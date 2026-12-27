import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import { getWorkspace } from "@/lib/server/workspace";

import { HrProvider } from "./_components/hr-provider";
import { HrShell } from "./_components/hr-shell";

export default async function HrLayout({ children }: Readonly<{ children: ReactNode }>) {
  const workspace = await getWorkspace();
  if (!workspace) redirect("/onboarding");

  return (
    <HrProvider key={workspace.organisation.id} workspace={workspace}>
      <HrShell>{children}</HrShell>
    </HrProvider>
  );
}
