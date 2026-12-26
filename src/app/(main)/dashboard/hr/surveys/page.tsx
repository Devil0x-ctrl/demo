import type { Metadata } from "next";

import { SurveysView } from "./_components/surveys-view";

export const metadata: Metadata = { title: "Staff surveys" };

export default function Page() {
  return <SurveysView />;
}
