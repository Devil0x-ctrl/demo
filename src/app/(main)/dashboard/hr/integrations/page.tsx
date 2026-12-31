import type { Metadata } from "next";

import { getSignInProviders } from "@/lib/auth-providers";
import { builtInAccount } from "@/lib/server/email";

import { IntegrationsView } from "./_components/integrations-view";

export const metadata: Metadata = { title: "Integrations" };

export default function Page() {
  return (
    <IntegrationsView
      canEmail={builtInAccount() !== null}
      signInWith={getSignInProviders().map(({ label }) => label)}
    />
  );
}
