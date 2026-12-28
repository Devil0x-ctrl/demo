import type { Metadata } from "next";

import { RentView } from "../_components/rent-view";

export const metadata: Metadata = { title: "Rent & landlords" };

export default function Page() {
  return <RentView />;
}
