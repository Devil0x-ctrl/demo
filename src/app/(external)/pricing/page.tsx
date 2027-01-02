import type { Metadata } from "next";

import { Pricing } from "./_components/pricing";

export const metadata: Metadata = {
  title: "Example prices",
  description: "See what the app could cost for a company of your size.",
  // Stays out of search engines until the prices are decided.
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Pricing />;
}
