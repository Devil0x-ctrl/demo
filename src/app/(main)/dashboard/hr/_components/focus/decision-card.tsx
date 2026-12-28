"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { TriangleAlert } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { type Decision, isWeekend } from "@/lib/hr/decisions";
import { formatDate } from "@/lib/hr/format";

import { useHr } from "../hr-provider";
import { RecordDialog } from "../record-dialog";

/** What saying no is called for each kind, the same as on its own page. */
const NO = {
  leave: { label: "Decline", title: "Decline this request", question: "Reason", submit: "Decline request" },
  expense: { label: "Reject", title: "Reject this claim", question: "Reason", submit: "Reject claim" },
  hours: {
    label: "Return",
    title: "Return these hours",
    question: "What needs changing?",
    submit: "Return hours",
  },
};

const PAGES = {
  leave: "/dashboard/hr/leave",
  expense: "/dashboard/hr/expenses",
  hours: "/dashboard/hr/attendance",
};

/** A fast second press must not land on the next person's request. */
const PAUSE_MS = 600;

/** Saves an answer in the same way as the page for that kind of request. */
function useAnswer() {
  const { update } = useHr();

  return async (decision: Decision, isYes: boolean, note: string | null) => {
    if (decision.type === "leave") {
      const changes = { status: isYes ? "approved" : "declined", review_note: note } as const;
      return Boolean(
        await update("leave_requests", decision.request.id, changes, isYes ? "Leave approved" : "Leave declined"),
      );
    }
    if (decision.type === "expense") {
      const changes = { status: isYes ? "approved" : "rejected", review_note: note } as const;
      return Boolean(await update("expenses", decision.claim.id, changes, isYes ? "Claim approved" : "Claim rejected"));
    }
    const changes = { status: isYes ? "approved" : "rejected", review_note: note } as const;
    const last = decision.timesheets.length - 1;
    for (const [index, row] of decision.timesheets.entries()) {
      const message = index === last ? (isYes ? "Hours approved" : "Hours returned") : undefined;
      // Stops at the first problem. Whatever is left stays on the card to try again.
      if (!(await update("timesheets", row.id, changes, message))) return false;
    }
    return true;
  };
}

/** The panel in the middle of the Focus home page. Edges behind it show that more are waiting. */
export function FocusPanel({ behind = 0, children }: Readonly<{ behind?: number; children: ReactNode }>) {
  return (
    <div className="mx-auto w-full max-w-205">
      {behind > 1 && <div aria-hidden="true" className="bg-muted mx-10 h-3 rounded-t-3xl sm:mx-14 sm:h-4" />}
      {behind > 0 && <div aria-hidden="true" className="bg-border mx-5 h-3 rounded-t-3xl sm:mx-7 sm:h-4" />}
      <div className="bg-card relative rounded-4xl border p-6 shadow-[0_30px_60px_-30px] shadow-black/20 sm:rounded-[2.5rem] sm:p-10 md:px-14 md:py-12 dark:shadow-black/60">
        {children}
      </div>
    </div>
  );
}

export const focusTitle =
  "text-4xl leading-[1.06] font-semibold tracking-[-0.045em] text-balance sm:text-5xl md:text-6xl";
export const bigButton = "h-14 px-8 text-lg font-semibold";

interface DecisionCardProps {
  decision: Decision;
  count: number;
  /** This card replaced another. It takes the keyboard focus, and waits a moment before it can be answered. */
  isNext: boolean;
  onLater: () => void;
}

export function DecisionCard({ decision, count, isNext, onLater }: Readonly<DecisionCardProps>) {
  const answer = useAnswer();
  const [isBusy, setIsBusy] = useState(isNext);
  const heading = useRef<HTMLHeadingElement>(null);
  const no = NO[decision.type];

  useEffect(() => {
    if (!isNext) return;
    heading.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setIsBusy(false), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [isNext]);

  const approve = async () => {
    setIsBusy(true);
    // Once saved, the next card takes this one's place.
    if (!(await answer(decision, true, null))) setIsBusy(false);
  };

  return (
    <article className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 flex flex-col duration-300">
      <p className="text-muted-foreground">{count === 1 ? "1 decision for you" : `${count} decisions for you`}</p>
      <h1 ref={heading} tabIndex={-1} className={cn(focusTitle, "mt-2 break-words outline-none")}>
        {decision.title}
      </h1>
      <p className="text-muted-foreground mt-3 text-lg">{decision.kind}</p>
      {decision.days.length > 0 && (
        <ol aria-label="The days asked for" className="mt-7 grid grid-cols-7 gap-1.5 sm:gap-2">
          {decision.days.map(({ date, isAsked }) => (
            <li
              key={date}
              className={cn(
                "rounded-xl py-2.5 text-center sm:rounded-2xl sm:py-3.5",
                isAsked ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                isAsked && isWeekend(date) && "opacity-70",
              )}
            >
              <span className="block text-xs sm:text-sm">{formatDate(date, { weekday: "short" })}</span>
              <span className="block text-lg font-semibold sm:text-2xl">{formatDate(date, { day: "numeric" })}</span>
              {isAsked && <span className="sr-only">asked for</span>}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-7 flex max-w-[34em] flex-col gap-2 text-lg leading-relaxed">
        {decision.type === "hours" ? (
          <ul className="flex flex-col gap-1">
            {decision.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        ) : (
          <p>{decision.facts.join(" ")}</p>
        )}
        {decision.note && <p className="text-muted-foreground break-words">They wrote: “{decision.note}”</p>}
        {decision.warning && (
          <p className="flex items-start gap-2 font-medium">
            <TriangleAlert className="text-destructive mt-1.5 size-5 shrink-0" aria-hidden="true" />
            {decision.warning}
          </p>
        )}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button className={cn(bigButton, "flex-1 sm:flex-none")} disabled={isBusy} onClick={() => void approve()}>
          Approve
        </Button>
        <RecordDialog
          label={no.label}
          title={no.title}
          fields={[{ name: "note", label: no.question, type: "textarea", required: true }]}
          submitLabel={no.submit}
          buttonProps={{
            variant: "secondary",
            disabled: isBusy,
            className: cn(bigButton, "flex-1 sm:flex-none"),
          }}
          onSubmit={(values) => answer(decision, false, values.note)}
        />
        <div className="flex flex-wrap items-center">
          {count > 1 && (
            <Button variant="ghost" className="h-12 px-4 text-base" disabled={isBusy} onClick={onLater}>
              Decide later
            </Button>
          )}
          <Link
            className={cn(buttonVariants({ variant: "ghost" }), "text-muted-foreground h-12 px-4 text-base")}
            href={PAGES[decision.type]}
          >
            See all
          </Link>
        </div>
      </div>
    </article>
  );
}
