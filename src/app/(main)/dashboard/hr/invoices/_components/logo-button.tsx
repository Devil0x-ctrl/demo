"use client";

import { type ComponentProps, useRef, useState } from "react";

import { ImagePlus, Trash2 } from "lucide-react";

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

import { useHr } from "../../_components/hr-provider";
import { shrinkLogo } from "./shrink-logo";

/** Adds, changes or removes the logo on the company's invoices. Needs the invoice details first. */
export function LogoButton({ size }: Readonly<{ size?: ComponentProps<typeof Button>["size"] }>) {
  const { data, update } = useHr();
  const profile = data.billing_profiles.at(0);
  const saved = profile?.logo ?? null;
  const input = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [logo, setLogo] = useState<string | null>(saved);
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  if (!profile) return null;

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setIsBusy(true);
    setProblem(null);
    try {
      setLogo(await shrinkLogo(file));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "This picture could not be opened.");
    }
    setIsBusy(false);
  };

  const save = async () => {
    setIsBusy(true);
    const done = await update("billing_profiles", profile.id, { logo }, logo ? "Logo saved" : "Logo removed");
    setIsBusy(false);
    if (done) setIsOpen(false);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        setLogo(saved);
        setProblem(null);
      }}
    >
      <DialogTrigger render={<Button variant="outline" size={size} />}>
        <ImagePlus data-icon="inline-start" />
        {saved ? "Change logo" : "Add logo"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your logo</DialogTitle>
          <DialogDescription>
            It shows at the top of all your invoices, on screen, in the PDF and on your customer's link.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-36 items-center justify-center rounded-lg border bg-white p-6">
          {logo ? (
            // biome-ignore lint/performance/noImgElement: a small picture kept with the company's own details
            <img src={logo} alt="Your logo" className="max-h-24 max-w-full object-contain" />
          ) : (
            <p className="text-sm text-neutral-600">No logo yet</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={isBusy} onClick={() => input.current?.click()}>
            <ImagePlus data-icon="inline-start" />
            {logo ? "Choose another picture" : "Choose a picture"}
          </Button>
          {logo && (
            <Button variant="ghost" disabled={isBusy} onClick={() => setLogo(null)}>
              <Trash2 data-icon="inline-start" />
              Remove
            </Button>
          )}
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Logo picture"
            className="hidden"
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              // Lets the same file be chosen again.
              event.target.value = "";
            }}
          />
        </div>
        {problem ? (
          <p role="alert" className="text-destructive text-sm">
            {problem}
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            PNG, JPG or WebP. A wide logo on a clear or white background looks best.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button disabled={isBusy || logo === saved} onClick={() => void save()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
