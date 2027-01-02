import { notFound } from "next/navigation";

import type { Metadata } from "next";

import { InvoiceDocument } from "@/components/invoice/invoice-document";
import { PrintButton } from "@/components/invoice/print-button";
import type { PublicInvoice } from "@/lib/hr/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Invoice",
  description: "View and print your invoice.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Opened by customers without an account. The long random link is the key. */
export default async function PublicInvoicePage({ params }: PageProps<"/i/[token]">) {
  const { token } = await params;
  if (!isSupabaseConfigured() || !/^[0-9a-f]{64}$/.test(token)) notFound();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_invoice", { token });
  if (error) throw new Error("This invoice could not be loaded.");
  if (!data) notFound();
  const invoice = data as PublicInvoice & { logo?: string | null; design?: string | null; colour?: string | null };

  return (
    <main className="bg-muted min-h-dvh p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-semibold">Invoice from {invoice.seller?.business_name}</h1>
          <PrintButton fileName={`Invoice ${invoice.number}`}>
            <InvoiceDocument invoice={invoice} logo={invoice.logo} design={invoice.design} colour={invoice.colour} />
          </PrintButton>
        </div>
        <InvoiceDocument invoice={invoice} logo={invoice.logo} design={invoice.design} colour={invoice.colour} />
        <p className="text-muted-foreground text-sm">
          Not expecting this? Check the bank details with the business by phone, using a number you already trust,
          before you pay.
        </p>
      </div>
    </main>
  );
}
