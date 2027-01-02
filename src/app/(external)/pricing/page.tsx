import type { Metadata } from "next";

import { MONTHLY_PRICE, MOST_PEOPLE } from "@/config/pricing";

import { Pricing } from "./_components/pricing";

export const metadata: Metadata = {
  title: "Price",
  description: `£${MONTHLY_PRICE} a month for up to ${MOST_PEOPLE} staff, with every tool included.`,
};

export default function Page() {
  return <Pricing />;
}
