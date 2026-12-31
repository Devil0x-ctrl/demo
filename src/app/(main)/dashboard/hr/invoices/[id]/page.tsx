import type { Metadata } from "next";

import { builtInAccount } from "@/lib/server/email";

import { InvoicePage } from "../_components/invoice-page";

export const metadata: Metadata = { title: "Invoice" };

export default async function Page({ params }: PageProps<"/dashboard/hr/invoices/[id]">) {
  const { id } = await params;
  const canEmail = builtInAccount() !== null;
  return <InvoicePage key={id} id={id} canEmail={canEmail} />;
}
