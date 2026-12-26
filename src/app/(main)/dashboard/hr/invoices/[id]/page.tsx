import type { Metadata } from "next";

import { InvoicePage } from "../_components/invoice-page";

export const metadata: Metadata = { title: "Invoice" };

export default async function Page({ params }: PageProps<"/dashboard/hr/invoices/[id]">) {
  const { id } = await params;
  const canEmail = Boolean(process.env.RESEND_API_KEY?.trim() && process.env.INVOICE_FROM_EMAIL?.trim());
  return <InvoicePage key={id} id={id} canEmail={canEmail} />;
}
