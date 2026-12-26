import type { Metadata } from "next";

import { getSignInProviders } from "@/lib/auth-providers";

import { IntegrationsView } from "./_components/integrations-view";

export const metadata: Metadata = { title: "Integrations" };

export default function Page() {
  return (
    <IntegrationsView
      canEmail={Boolean(process.env.RESEND_API_KEY?.trim() && process.env.INVOICE_FROM_EMAIL?.trim())}
      signInWith={getSignInProviders().map(({ label }) => label)}
    />
  );
}
