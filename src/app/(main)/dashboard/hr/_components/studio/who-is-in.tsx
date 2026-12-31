"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatTime, toDateKey, todayKey } from "@/lib/hr/format";
import { fullName, isOnLeave } from "@/lib/hr/metrics";

import { useHr } from "../hr-provider";
import { usePeople } from "../use-people";
import { PersonAvatar } from "./person-avatar";

const SHOWN = 6;
const TABS = [
  { id: "working", label: "Working", none: "Nobody has a published shift today." },
  { id: "off", label: "Off", none: "Nobody has approved leave today." },
  { id: "all", label: "Everyone", none: "Add your people to see them here." },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function WhoIsIn() {
  const { data } = useHr();
  const { current } = usePeople();
  const today = todayKey();
  const rows = current.map((person) => {
    const shift = data.shifts
      .filter(
        (item) =>
          item.employee_id === person.id &&
          item.status === "published" &&
          toDateKey(new Date(item.starts_at)) === today,
      )
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
    const isOff = isOnLeave(data, person.id, today);
    return { person, shift: isOff ? undefined : shift, isOff };
  });
  const lists: Record<Tab, typeof rows> = {
    working: rows.filter((row) => row.shift),
    off: rows.filter((row) => row.isOff),
    all: rows,
  };
  const [tab, setTab] = useState<Tab>(lists.working.length > 0 ? "working" : "all");
  const list = lists[tab];

  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle>Who is in today</CardTitle>
        <CardDescription>From published shifts and approved leave</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ToggleGroup
          aria-label="Which people"
          className="studio-switch w-full"
          value={[tab]}
          onValueChange={(value: string[]) => {
            const next = TABS.find((item) => item.id === value[0]);
            if (next) setTab(next.id);
          }}
        >
          {TABS.map(({ id, label }) => (
            <ToggleGroupItem key={id} value={id} className="flex-1">
              {label}
              <span className="tabular-nums opacity-60">{lists[id].length}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {list.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">{TABS.find((item) => item.id === tab)?.none}</p>
        ) : (
          <ul className="divide-y">
            {list.slice(0, SHOWN).map(({ person, shift, isOff }) => (
              <li key={person.id} className="flex items-center gap-3 py-3 first:pt-1">
                <PersonAvatar id={person.id} name={fullName(person)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{fullName(person)}</span>
                  <span className="text-muted-foreground block truncate text-sm">{person.job_title}</span>
                </span>
                {shift && (
                  <span className="text-right text-sm tabular-nums">
                    {formatTime(shift.starts_at)}
                    <span className="text-muted-foreground block text-xs">to {formatTime(shift.ends_at)}</span>
                  </span>
                )}
                {isOff && (
                  <Badge variant="outline" data-tone="wait">
                    Off
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
        <Link
          className={cn(buttonVariants({ size: "sm", variant: "secondary" }), "mt-auto w-fit")}
          href="/dashboard/hr/employees"
        >
          {list.length > SHOWN ? `See all ${current.length} people` : "Open employees"}
        </Link>
      </CardContent>
    </Card>
  );
}
