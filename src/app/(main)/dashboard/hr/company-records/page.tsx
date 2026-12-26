import type { Metadata } from "next";

import { CompanyRecordsView } from "./_components/company-records-view";

export const metadata: Metadata = { title: "Licences & insurance" };

export default function Page() {
  return <CompanyRecordsView />;
}
