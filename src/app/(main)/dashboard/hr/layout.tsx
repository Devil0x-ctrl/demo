import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import { DEMO_WORKSPACE } from "@/lib/hr/demo-data";
import { getLiveWorkspace } from "@/lib/hr/workspace";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { HrProvider } from "./_components/hr-provider";
import { HrShell } from "./_components/hr-shell";

export default async function HrLayout({ children }: Readonly<{ children: ReactNode }>) {
  const workspace = isSupabaseConfigured()
    ? await getLiveWorkspace(await createSupabaseServerClient())
    : DEMO_WORKSPACE;
  if (!workspace) redirect("/onboarding");

  return (
    <HrProvider key={workspace.organisation.id} workspace={workspace}>
      <HrShell>{children}</HrShell>
    </HrProvider>
  );
}
