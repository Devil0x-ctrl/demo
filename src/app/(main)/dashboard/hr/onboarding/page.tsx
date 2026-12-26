import type { Metadata } from "next";

import { OnboardingView } from "./_components/onboarding-view";

export const metadata: Metadata = { title: "Onboarding & offboarding" };

export default function Page() {
  return <OnboardingView />;
}
