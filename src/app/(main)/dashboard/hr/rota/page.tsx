import type { Metadata } from "next";

import { RotaView } from "./_components/rota-view";

export const metadata: Metadata = { title: "Rota & scheduling" };

export default function Page() {
  return <RotaView />;
}
