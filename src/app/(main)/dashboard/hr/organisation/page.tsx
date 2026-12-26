import type { Metadata } from "next";

import { OrganisationView } from "./_components/organisation-view";

export const metadata: Metadata = { title: "Organisation profile" };

export default function Page() {
  return <OrganisationView />;
}
