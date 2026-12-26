"use client";

import Link from "next/link";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PeopleRecord } from "@/lib/hr/types";
import { num, text, workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid } from "../../_components/page-kit";
import { usePeople } from "../../_components/use-people";

/** What to do for each mix of potential and performance. */
const BOXES: Record<string, [title: string, idea: string]> = {
  "3-1": ["In the wrong job?", "Find out what is getting in the way."],
  "3-2": ["Growing fast", "Give bigger tasks and coaching."],
  "3-3": ["Future leader", "Plan the next move and keep them."],
  "2-1": ["Needs direction", "Agree clear goals and check in often."],
  "2-2": ["Steady and able", "Build skills for the next step."],
  "2-3": ["Strong now", "Stretch them and share their know-how."],
  "1-1": ["Needs support", "Make a fair plan with help and dates."],
  "1-2": ["Reliable", "Keep them engaged where they are."],
  "1-3": ["Expert", "Value what they know. Ask them to teach."],
};

export function TalentGridView() {
  const { data, can } = useHr();
  const { nameOf, current } = usePeople();
  if (!can.manageHr) return <EmptyState title="The talent grid is private" description="Only HR can open it." />;

  const working = new Set(current.map((person) => person.id));
  const latest = new Map<string, PeopleRecord>();
  for (const row of data.people_records) {
    if (
      row.module !== "talent_reviews" ||
      row.status === "archived" ||
      !row.employee_id ||
      !working.has(row.employee_id)
    )
      continue;
    const other = latest.get(row.employee_id);
    if (!other || text(row.data.review_on) > text(other.data.review_on)) latest.set(row.employee_id, row);
  }
  const reviews = [...latest.values()];
  const inBox = (potential: number, performance: number) =>
    reviews.filter((row) => num(row.data.potential) === potential && num(row.data.performance) === performance);
  const atRisk = reviews.filter((row) => num(row.data.leaving_risk) === 3);

  return (
    <>
      <PageHeader
        section="Talent"
        title="Talent grid"
        description="Performance and potential together, so you can plan who to develop. Private to HR."
      >
        <Link className={cn(buttonVariants())} href={workUrl("talent_reviews")}>
          Add or change ratings
        </Link>
      </PageHeader>
      <StatGrid
        stats={[
          { label: "People rated", value: reviews.length, note: `Out of ${current.length}` },
          { label: "Future leaders", value: inBox(3, 3).length },
          { label: "Might leave", value: atRisk.length, note: "Rated high risk" },
          { label: "Need support", value: inBox(1, 1).length + inBox(2, 1).length },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle>Potential and performance</CardTitle>
          <CardDescription>Performance rises from left to right. Potential rises from bottom to top.</CardDescription>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <EmptyState title="Nobody is rated yet" description="Add a talent review to place someone on the grid." />
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {[3, 2, 1].flatMap((potential) =>
                [1, 2, 3].map((performance) => {
                  const [title, idea] = BOXES[`${potential}-${performance}`];
                  const people = inBox(potential, performance);
                  return (
                    <section
                      key={title}
                      className="flex min-h-32 flex-col gap-2 rounded-lg border p-3"
                      aria-label={title}
                    >
                      <div>
                        <h3 className="font-medium">{title}</h3>
                        <p className="text-muted-foreground text-xs">{idea}</p>
                      </div>
                      <ul className="flex flex-wrap gap-1">
                        {people.map((row) => (
                          <li key={row.id}>
                            <Link
                              className={cn(buttonVariants({ size: "sm", variant: "secondary" }))}
                              href={workUrl("talent_reviews", row.id)}
                            >
                              {nameOf(row.employee_id ?? "")}
                              {num(row.data.leaving_risk) === 3 && " (might leave)"}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                }),
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
