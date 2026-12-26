"use client";

import { useState } from "react";

import { Printer } from "lucide-react";
import { createPortal, flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import type { PublicInvoice } from "@/lib/hr/types";

import { InvoiceDocument } from "./invoice-document";

/** Prints only the invoice. "Save as PDF" is a choice in the browser's print window. */
export function PrintButton({ invoice }: Readonly<{ invoice: PublicInvoice }>) {
  const [printing, setPrinting] = useState(false);

  const print = () => {
    const title = document.title;
    // The printable copy must be on the page before the print window opens.
    flushSync(() => setPrinting(true));
    // Browsers suggest the page title as the PDF file name.
    document.title = `Invoice ${invoice.number ?? "draft"}`;
    window.addEventListener(
      "afterprint",
      () => {
        document.title = title;
        setPrinting(false);
      },
      { once: true },
    );
    window.print();
  };

  return (
    <>
      <Button variant="outline" disabled={printing} onClick={print}>
        <Printer data-icon="inline-start" />
        Print or save PDF
      </Button>
      {printing &&
        createPortal(
          <div data-print-root className="hidden">
            <InvoiceDocument invoice={invoice} />
          </div>,
          document.body,
        )}
    </>
  );
}
