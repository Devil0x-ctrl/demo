import type { Metadata } from "next";

import { DocumentsView } from "./_components/documents-view";

export const metadata: Metadata = { title: "Documents & contracts" };

export default function Page() {
  return <DocumentsView />;
}
