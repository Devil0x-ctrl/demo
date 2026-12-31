"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { ChevronLeft, ChevronRight, Palmtree } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, formatDate, formatTime, startOfWeek, toDateKey, todayKey } from "@/lib/hr/format";
import { fullName, overlaps } from "@/lib/hr/metrics";

import { useHr } from "../hr-provider";
import { EmptyState } from "../page-kit";
import { usePeople } from "../use-people";
import { PersonAvatar } from "./person-avatar";

const SHOWN = 6;
const DAYS = 7;

/** Who is working and who is away, one week at a time. It says that someone is off, never why. */
export function WeekPlan() {
  const { data, can } = useHr();
  const { current } = usePeople();
  const today = todayKey();
  const thisWeek = startOfWeek(today);
  const [monday, setMonday] = useState(thisWeek);
  const days = Array.from({ length: DAYS }, (_, index) => addDays(monday, index));
  const sunday = days[DAYS - 1];

  const shifts = data.shifts.filter((shift) => {
    const day = toDateKey(new Date(shift.starts_at));
    return shift.status === "published" && day >= monday && day <= sunday;
  });
  const leave = data.leave_requests.filter(
    (request) => ["approved", "pending"].includes(request.status) && overlaps(request, monday, sunday),
  );
  const planned = current
    .map((person) => ({
      person,
      shifts: shifts.filter((shift) => shift.employee_id === person.id),
      leave: leave.filter((request) => request.employee_id === person.id),
    }))
    .filter((row) => row.shifts.length + row.leave.length > 0)
    // People who are away change the plan the most, so they come first.
    .sort((a, b) => b.leave.length - a.leave.length || b.shifts.length - a.shifts.length);

  const heading = `${formatDate(monday, { day: "numeric", month: "short" })} to ${formatDate(sunday, { day: "numeric", month: "short" })}`;

  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle>{can.review ? "The week" : "Your week"}</CardTitle>
        <CardDescription aria-live="polite">{heading}</CardDescription>
        <CardAction className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Week before"
            onClick={() => setMonday(addDays(monday, -DAYS))}
          >
            <ChevronLeft />
          </Button>
          <Button size="sm" variant="outline" disabled={monday === thisWeek} onClick={() => setMonday(thisWeek)}>
            This week
          </Button>
          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Week after"
            onClick={() => setMonday(addDays(monday, DAYS))}
          >
            <ChevronRight />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {planned.length === 0 ? (
          <EmptyState title="Nothing planned" description="Published shifts and leave for this week show here." />
        ) : (
          // Scrolls sideways inside the panel on a phone, with the names staying put.
          <section className="studio-week" aria-label={`Plan for ${heading}`} tabIndex={-1}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{can.review ? "Person" : "You"}</th>
                  {days.map((day) => (
                    <th
                      key={day}
                      scope="col"
                      data-today={day === today || undefined}
                      aria-current={day === today ? "date" : undefined}
                    >
                      <span className="text-foreground text-base font-medium">
                        {formatDate(day, { day: "numeric" })}
                      </span>{" "}
                      {formatDate(day, { weekday: "short" })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {planned.slice(0, SHOWN).map((row) => (
                  <tr key={row.person.id}>
                    <th scope="row">
                      <span className="flex items-center gap-3">
                        <PersonAvatar id={row.person.id} name={fullName(row.person)} />
                        <span className="truncate font-medium max-sm:hidden">{fullName(row.person)}</span>
                        <span className="truncate font-medium sm:hidden">{row.person.first_name}</span>
                      </span>
                    </th>
                    {days.map((day) => {
                      const off = row.leave.find((request) => request.starts_on <= day && request.ends_on >= day);
                      const shift = row.shifts.find((item) => toDateKey(new Date(item.starts_at)) === day);
                      return (
                        <td key={day} data-today={day === today || undefined}>
                          {off ? (
                            <span className="studio-block" data-kind={off.status === "pending" ? "asked" : "off"}>
                              {off.status === "approved" && <Palmtree aria-hidden="true" />}
                              {off.status === "pending" ? "Asked" : "Off"}
                            </span>
                          ) : (
                            shift && (
                              <span className="studio-block" data-kind="shift">
                                {formatTime(shift.starts_at)}
                                <span className="opacity-70">to {formatTime(shift.ends_at)}</span>
                              </span>
                            )
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
        <div className="mt-auto flex flex-wrap gap-2">
          <Link className={cn(buttonVariants({ size: "sm", variant: "secondary" }))} href="/dashboard/hr/rota">
            {planned.length > SHOWN ? `See all ${planned.length} people` : "Open the rota"}
          </Link>
          <Link className={cn(buttonVariants({ size: "sm", variant: "ghost" }))} href="/dashboard/hr/leave">
            {can.review ? "Check leave requests" : "Request leave"}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
