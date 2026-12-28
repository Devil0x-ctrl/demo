import type { Metadata } from "next";

import { Home } from "./_components/home";

export const metadata: Metadata = { title: "HR overview" };

export default function Page() {
  return <Home />;
}
