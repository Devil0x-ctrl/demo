"use client";

import Link from "next/link";

import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatTime, toDateKey, todayKey } from "@/lib/hr/format";

import { useHr } from "../hr-provider";
import { useClock } from "../use-clock";
import { greeting } from "../use-home";
import { bigButton, focusTitle } from "./decision-card";

/** What someone sees when there is nothing for them to decide: their own day. */
export function MyDay({ isReviewer }: Readonly<{ isReviewer: boolean }>) {
  const { workspace, data, ownEmployeeId } = useHr();
  const { openClock, clockIn, clockOut } = useClock();
  const today = todayKey();
  const now = new Date().toISOString();
  const next = data.shifts
    .filter((shift) => shift.employee_id === ownEmployeeId && shift.status === "published" && shift.ends_at > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const day = next && toDateKey(new Date(next.starts_at));
  const place = next?.location ? ` at ${next.location}` : "";

  const facts = [
    openClock &&
      `You clocked in at ${formatTime(openClock.clock_in)}${openClock.work_date === today ? "" : ` on ${formatDate(openClock.work_date)}`}.`,
    next &&
      `Your next shift is ${day === today ? "today" : formatDate(day, { weekday: "long", day: "numeric", month: "long" })}, ${formatTime(next.starts_at)} to ${formatTime(next.ends_at)}${place}.`,
  ].filter(Boolean);

  return (
    <article className="flex flex-col">
      <p className="text-muted-foreground">{formatDate(today, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1 className={cn(focusTitle, "mt-2 break-words")}>
        {greeting()}, {workspace.user.name.split(" ")[0]}.
      </h1>
      <p className="mt-5 max-w-[34em] text-lg leading-relaxed">
        {isReviewer && "Nothing is waiting for your decision. "}
        {facts.join(" ")}
        {!isReviewer && facts.length === 0 && "What would you like to do?"}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {ownEmployeeId && (
          <Button className={bigButton} onClick={() => void (openClock ? clockOut() : clockIn())}>
            {openClock ? "Clock out" : "Clock in"}
          </Button>
        )}
        <Link className={cn(buttonVariants({ variant: "secondary" }), bigButton)} href="/dashboard/hr/leave">
          Request leave
        </Link>
        <Link className={cn(buttonVariants({ variant: "secondary" }), bigButton)} href="/dashboard/hr/expenses">
          Claim an expense
        </Link>
      </div>
    </article>
  );
}
