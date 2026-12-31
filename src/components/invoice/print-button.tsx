"use client";

import { type ReactNode, useState } from "react";

import { Printer } from "lucide-react";
import { createPortal, flushSync } from "react-dom";

import { Button } from "@/components/ui/button";

/** Prints only the document passed in. "Save as PDF" is a choice in the browser's print window. */
export function PrintButton({ fileName, children }: Readonly<{ fileName: string; children: ReactNode }>) {
  const [printing, setPrinting] = useState(false);

  const print = async () => {
    const title = document.title;
    // The printable copy must be on the page before the print window opens.
    flushSync(() => setPrinting(true));
    // A picture that is still loading would print as a gap.
    const pictures = [...document.querySelectorAll<HTMLImageElement>("[data-print-root] img")];
    if (pictures.length > 0) await Promise.allSettled(pictures.map((picture) => picture.decode()));
    // Browsers suggest the page title as the PDF file name.
    document.title = fileName;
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
      <Button variant="outline" disabled={printing} onClick={() => void print()}>
        <Printer data-icon="inline-start" />
        Print or save PDF
      </Button>
      {printing &&
        createPortal(
          <div data-print-root className="hidden">
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
