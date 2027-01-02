"use client";

import { type ComponentProps, useEffect, useId, useState } from "react";

import { cn } from "cn";
import { Palette } from "lucide-react";

import { InvoiceDocument } from "@/components/invoice/invoice-document";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DEFAULT_COLOUR,
  INVOICE_COLOURS,
  INVOICE_DESIGNS,
  readColour,
  readDesign,
  suggestDesign,
} from "@/lib/hr/invoice-design";
import type { PublicInvoice } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { logoColour } from "./logo-colour";
import { sampleInvoice } from "./sample-invoice";

/** The width an invoice is drawn at before it is made smaller. */
const PAPER = 720;

function Miniature({ width, ...paper }: Readonly<ComponentProps<typeof InvoiceDocument> & { width: number }>) {
  return (
    <div
      inert
      aria-hidden="true"
      className="pointer-events-none overflow-hidden rounded-md border bg-white"
      style={{ width, height: width * 1.3 }}
    >
      <div className="origin-top-left" style={{ width: PAPER, transform: `scale(${width / PAPER})` }}>
        <InvoiceDocument {...paper} />
      </div>
    </div>
  );
}

/** Chooses how the company's invoices look. Tries each design on their own details and logo. */
export function DesignButton({
  size,
  invoice,
}: Readonly<{ size?: ComponentProps<typeof Button>["size"]; invoice?: PublicInvoice }>) {
  const id = useId();
  const { workspace, data, update } = useHr();
  const profile = data.billing_profiles.at(0);
  const logo = profile?.logo ?? null;
  const savedDesign = readDesign(profile?.invoice_design);
  const savedColour = profile?.invoice_colour ?? null;
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [design, setDesign] = useState(savedDesign);
  const [picked, setPicked] = useState(savedColour);
  const [fromLogo, setFromLogo] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let isCurrent = true;
    setFromLogo(null);
    if (logo) void logoColour(logo).then((found) => isCurrent && setFromLogo(found));
    return () => {
      isCurrent = false;
    };
  }, [isOpen, logo]);

  if (!profile) return null;

  // Until someone picks a colour, the one in their logo is the best guess.
  const colour = picked ?? fromLogo ?? DEFAULT_COLOUR;
  const colours = [
    ...(fromLogo ? [{ value: fromLogo, label: "From your logo" }] : []),
    ...INVOICE_COLOURS.filter(({ value }) => value !== fromLogo),
  ];
  const suggested = suggestDesign(workspace.organisation.industry);
  const sample = invoice ?? sampleInvoice(profile, workspace.organisation.industry);
  const isSame = design === savedDesign && (design === "simple" || colour === savedColour);

  const save = async () => {
    setIsBusy(true);
    const done = await update(
      "billing_profiles",
      profile.id,
      { invoice_design: design, ...(design === "simple" ? {} : { invoice_colour: readColour(colour) }) },
      "Invoice design saved",
    );
    setIsBusy(false);
    if (done) setIsOpen(false);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        setDesign(savedDesign);
        setPicked(savedColour);
      }}
    >
      <DialogTrigger render={<Button variant="outline" size={size} />}>
        <Palette data-icon="inline-start" />
        Design
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>How should your invoices look?</DialogTitle>
          <DialogDescription>
            It is used for all your invoices, on screen, in the PDF and on your customer's link. The figures never
            change.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
          <div className="flex min-w-0 flex-col gap-5">
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="sr-only">Design</legend>
              {INVOICE_DESIGNS.map((option) => (
                <label
                  key={option.id}
                  className={cn(
                    "has-focus-visible:ring-ring relative flex cursor-pointer flex-col gap-2 rounded-lg border p-3 has-focus-visible:ring-2",
                    design === option.id ? "border-primary ring-primary ring-1" : "hover:bg-muted",
                  )}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`${id}-design`}
                    value={option.id}
                    checked={design === option.id}
                    aria-describedby={`${id}-${option.id}`}
                    onChange={() => setDesign(option.id)}
                  />
                  <Miniature width={118} invoice={sample} logo={logo} design={option.id} colour={colour} />
                  <span className="flex flex-wrap items-center gap-1.5 font-medium">
                    {option.label}
                    {option.id === suggested.design && <Badge variant="secondary">Suggested</Badge>}
                  </span>
                  <span id={`${id}-${option.id}`} className="text-muted-foreground text-xs">
                    {option.description}
                    {option.id === suggested.design && ` ${suggested.why}`}
                  </span>
                </label>
              ))}
            </fieldset>
            {design === "simple" ? (
              <p className="text-muted-foreground">Simple is always black and white, so there is no colour to pick.</p>
            ) : (
              <fieldset className="flex flex-wrap gap-2">
                <legend className="mb-2 font-medium">Colour</legend>
                {colours.map(({ value, label }) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={value === colour ? "secondary" : "ghost"}
                    aria-pressed={value === colour}
                    onClick={() => setPicked(value)}
                  >
                    <span
                      aria-hidden="true"
                      data-icon="inline-start"
                      className="size-4 rounded-full border"
                      style={{ backgroundColor: value }}
                    />
                    {label}
                  </Button>
                ))}
              </fieldset>
            )}
          </div>
          <div className="hidden lg:block">
            <Miniature width={400} invoice={sample} logo={logo} design={design} colour={colour} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button disabled={isBusy || isSame} onClick={() => void save()}>
            Use this design
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
