import type { Metadata } from "next";

import { PayReviewView } from "./_components/pay-review-view";

export const metadata: Metadata = { title: "Pay review" };

export default function Page() {
  return <PayReviewView />;
}
