"use client";

import { useEffect, useId, useRef, useState } from "react";

import Link from "next/link";

import { ArrowLeft, ArrowRight, MessageCircle, Sparkles, X } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";

import { useAskStore } from "../ask-store";
import { findPart } from "./find-part";
import { readMemory, saveMemory, useHelperStore } from "./helper-store";
import { Spotlight } from "./spotlight";
import { usePageHelp } from "./use-page-help";

const DELAY = 900;
const isBusy = () => document.querySelector('[role="dialog"]:not([data-help]), [role="alertdialog"]') !== null;

/**
 * Steps in the first time a demo visitor opens a page: what it is for, what needs doing now, and a short tour.
 * It comes by itself once for each page, never over something someone is doing, and can be switched off.
 */
export function PageHelper() {
  const id = useId();
  const { isOpen, setOpen } = useHelperStore();
  const ask = useAskStore((store) => store.ask);
  const openChat = useAskStore((store) => store.setOpen);
  const isAsking = useAskStore((store) => store.isOpen);
  const [step, setStep] = useState<number | null>(null);
  const card = useRef<HTMLElement>(null);
  const page = usePageHelp();
  const name = page?.key ?? null;

  useEffect(() => {
    if (!name) return;
    // A shared link can ask for the helper, even if this visitor has met it before.
    const isAskedFor = new URLSearchParams(window.location.search).has("help");
    const memory = readMemory();
    if (!isAskedFor && (memory.isOff || memory.seen.includes(name))) return;
    const timer = window.setTimeout(() => {
      if (isBusy()) return;
      setOpen(true);
      saveMemory({ ...memory, seen: [...new Set([...memory.seen, name])] });
    }, DELAY);
    return () => window.clearTimeout(timer);
  }, [name, setOpen]);

  // Leaving the page puts the helper away.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs for each page
  useEffect(
    () => () => {
      setOpen(false);
      setStep(null);
    },
    [name, setOpen],
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isBusy()) return;
      setOpen(false);
      setStep(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setOpen]);

  if (!page || !isOpen || isAsking) return null;
  const { help } = page;

  // Only parts that are on the page right now can be shown.
  const steps = help.steps.filter(({ on }) => findPart(on));
  const current = step === null ? null : steps[step];
  const isLast = step === steps.length - 1;
  const close = () => {
    setOpen(false);
    setStep(null);
  };
  const go = (next: number | null) => {
    setStep(next);
    // Screen readers and keyboards carry on from the new text.
    card.current?.focus({ preventScroll: true });
  };

  return (
    <>
      {current && <Spotlight key={step} on={current.on} />}
      <section
        ref={card}
        role="dialog"
        data-help="card"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
        className="bg-popover text-popover-foreground animate-in fade-in zoom-in-95 slide-in-from-bottom-3 fixed right-4 bottom-18 z-50 flex max-h-[min(32rem,calc(100dvh-6rem))] w-[min(23rem,calc(100vw-2rem))] origin-bottom-right flex-col gap-3 overflow-y-auto rounded-2xl border p-4 text-sm shadow-2xl outline-none motion-reduce:animate-none sm:right-6 sm:bottom-20 print:hidden"
      >
        <header className="flex items-center gap-2.5">
          <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <p className="text-muted-foreground flex-1">
            {current ? `Step ${(step ?? 0) + 1} of ${steps.length}` : "Your guide to this page"}
          </p>
          <Button size="icon-sm" variant="ghost" aria-label="Close the guide" onClick={close}>
            <X />
          </Button>
        </header>

        {current ? (
          <>
            <h2 id={`${id}-title`} className="sr-only">
              {help.title}
            </h2>
            <p id={`${id}-text`} className="text-base leading-relaxed">
              {current.text}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button size="sm" variant="ghost" onClick={() => go(step ? step - 1 : null)}>
                <ArrowLeft data-icon="inline-start" />
                Back
              </Button>
              {!isLast && (
                <Button size="sm" onClick={() => go((step ?? 0) + 1)}>
                  Next
                  <ArrowRight data-icon="inline-end" />
                </Button>
              )}
              {isLast &&
                (help.action ? (
                  <Link className={buttonVariants({ size: "sm" })} href={help.action.href} onClick={close}>
                    {help.action.label}
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                ) : (
                  <Button size="sm" onClick={close}>
                    Finish
                  </Button>
                ))}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <h2 id={`${id}-title`} className="text-lg leading-snug font-semibold tracking-tight">
                {help.title}
              </h2>
              <p id={`${id}-text`} className="text-muted-foreground leading-relaxed">
                {help.what}
              </p>
            </div>
            {help.now && (
              <p className="bg-muted rounded-xl p-3">
                <span className="font-medium">Right now: </span>
                {help.now}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {steps.length > 0 && <Button onClick={() => go(0)}>Show me around</Button>}
              {help.question !== null && (
                <Button
                  variant="outline"
                  onClick={() => {
                    close();
                    if (help.question) ask(help.question);
                    else openChat(true);
                  }}
                >
                  <MessageCircle data-icon="inline-start" />
                  Ask a question
                </Button>
              )}
            </div>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground w-fit cursor-pointer text-xs underline underline-offset-4"
              onClick={() => {
                saveMemory({ ...readMemory(), isOff: true });
                close();
              }}
            >
              Stop showing these by themselves
            </button>
          </>
        )}
      </section>
    </>
  );
}
