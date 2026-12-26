"use client";

import Link from "next/link";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { num, text, workUrl } from "@/lib/hr/work";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, StatGrid, TwoLine } from "../../_components/page-kit";
import { usePeople } from "../../_components/use-people";

const normalise = (skill: string) => skill.trim().toLowerCase();

export function SkillsMapView() {
  const { data, can } = useHr();
  const { nameOf, current } = usePeople();
  if (!can.review) return <EmptyState title="This page is private" description="Managers and HR can open it." />;

  const working = new Set(current.map((person) => person.id));
  const skills = data.people_records.filter(
    (row) => row.module === "skills" && row.status !== "retired" && row.employee_id && working.has(row.employee_id),
  );
  const rows = [...new Set(skills.map((row) => normalise(row.title)))].sort().map((key) => {
    const holders = skills
      .filter((row) => normalise(row.title) === key)
      .sort((a, b) => num(b.data.level) - num(a.data.level));
    return {
      id: key,
      title: holders[0].title.trim(),
      holders,
      able: new Set(holders.filter((row) => num(row.data.level) >= 3).map((row) => row.employee_id)).size,
      keen: holders.filter((row) => row.data.wants_more === "yes").length,
    };
  });
  const opportunities = data.people_records
    .filter((row) => row.module === "opportunities" && row.status === "open")
    .map((row) => {
      const wanted = text(row.data.skills).split(",").map(normalise).filter(Boolean);
      const people = new Map<string, { matched: string[]; keen: boolean }>();
      for (const skill of skills) {
        if (!skill.employee_id || !wanted.includes(normalise(skill.title))) continue;
        const entry = people.get(skill.employee_id) ?? { matched: [], keen: false };
        people.set(skill.employee_id, {
          matched: [...entry.matched, skill.title.trim()],
          keen: entry.keen || skill.data.wants_more === "yes",
        });
      }
      const matches = [...people].sort(
        ([, a], [, b]) => b.matched.length - a.matched.length || Number(b.keen) - Number(a.keen),
      );
      return { row, wanted, matches: matches.slice(0, 5) };
    });

  return (
    <>
      <PageHeader
        section="Talent"
        title="Skills map"
        description="What your people can do, where only one person can do it, and who fits an opportunity."
      >
        <Link className={cn(buttonVariants())} href={workUrl("skills")}>
          Add or confirm skills
        </Link>
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Skills recorded", value: rows.length },
          {
            label: "Only one person can do",
            value: rows.filter((row) => row.able === 1).length,
            note: "Train someone else",
          },
          { label: "Nobody can do alone", value: rows.filter((row) => row.able === 0).length },
          { label: "Waiting to be confirmed", value: skills.filter((row) => row.status === "claimed").length },
        ]}
      />
      <RecordTable
        title="Every skill"
        rows={rows}
        emptyTitle="No skills yet"
        emptyDescription="Add skills for your team to see the gaps."
        searchText={(row) => `${row.title} ${row.holders.map((holder) => nameOf(holder.employee_id ?? "")).join(" ")}`}
        columns={[
          {
            header: "Skill",
            cell: (row) => (
              <TwoLine primary={row.title} secondary={row.keen > 0 ? `${row.keen} want to use it more` : undefined} />
            ),
          },
          {
            header: "Can do it alone",
            align: "right",
            cell: (row) => <span className={row.able < 2 ? "text-destructive" : undefined}>{row.able}</span>,
          },
          {
            header: "Who",
            cell: (row) => (
              <span className="whitespace-normal">
                {row.holders
                  .map((holder) => `${nameOf(holder.employee_id ?? "")} (${text(holder.data.level)})`)
                  .join(", ")}
              </span>
            ),
          },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle>Who fits your opportunities</CardTitle>
          <CardDescription>Matched on recorded skills only. Talk to people before you decide.</CardDescription>
        </CardHeader>
        <CardContent>
          {opportunities.length === 0 ? (
            <EmptyState title="No open opportunities" description="Open one to see who fits." />
          ) : (
            <ItemGroup>
              {opportunities.map(({ row, wanted, matches }) => (
                <Item key={row.id} variant="outline" size="sm">
                  <ItemContent>
                    <ItemTitle>{row.title}</ItemTitle>
                    <ItemDescription className="line-clamp-none">
                      {matches.length === 0
                        ? "Nobody has these skills recorded yet."
                        : matches
                            .map(
                              ([id, match]) =>
                                `${nameOf(id)}: ${match.matched.length} of ${wanted.length} skills${match.keen ? ", keen to do more" : ""}`,
                            )
                            .join(". ")}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
    </>
  );
}
