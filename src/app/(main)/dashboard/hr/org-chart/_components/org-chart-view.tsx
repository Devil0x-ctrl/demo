"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { ChevronDown, ChevronRight } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fullName } from "@/lib/hr/metrics";
import { buildOrgTree, type OrgNode } from "@/lib/hr/planning";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatGrid } from "../../_components/page-kit";
import { usePeople } from "../../_components/use-people";

/** More people than this is hard for one person to support well. */
const LARGE_TEAM = 10;

const depthOf = (node: OrgNode): number => 1 + Math.max(0, ...node.reports.map(depthOf));
const flatten = (nodes: OrgNode[]): OrgNode[] => nodes.flatMap((node) => [node, ...flatten(node.reports)]);

function Branch({ node }: Readonly<{ node: OrgNode }>) {
  const { find } = usePeople();
  const [open, setOpen] = useState(true);
  const person = find(node.id);
  if (!person) return null;
  const count = node.reports.length;

  return (
    <li className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2 rounded-lg border p-3">
        {count > 0 ? (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-expanded={open}
            aria-label={`${open ? "Hide" : "Show"} ${fullName(person)}'s team`}
            onClick={() => setOpen(!open)}
          >
            {open ? <ChevronDown /> : <ChevronRight />}
          </Button>
        ) : (
          <span className="size-7 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{fullName(person)}</p>
          <p className="text-muted-foreground text-sm break-words">
            {[person.job_title, person.department].filter(Boolean).join(" · ")}
          </p>
        </div>
        {count > 0 && (
          <span className={cn("shrink-0 text-sm", count > LARGE_TEAM ? "text-destructive" : "text-muted-foreground")}>
            {count} {count === 1 ? "report" : "reports"}
          </span>
        )}
      </div>
      {open && count > 0 && (
        <ul className="ml-3 flex flex-col gap-2 border-l pl-3 sm:ml-6 sm:pl-6">
          {node.reports.map((report) => (
            <Branch key={report.id} node={report} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function OrgChartView() {
  const { can } = useHr();
  const { current } = usePeople();
  if (!can.review) return <EmptyState title="This page is private" description="Managers and HR can open it." />;

  const tree = buildOrgTree(current);
  const nodes = flatten(tree);
  const managers = nodes.filter((node) => node.reports.length > 0);
  const largest = Math.max(0, ...managers.map((node) => node.reports.length));

  return (
    <>
      <PageHeader
        section="People"
        title="Org chart"
        description="Who reports to whom. It is drawn from each person's line manager."
      >
        {can.manageHr && (
          <Link className={cn(buttonVariants({ variant: "outline" }))} href="/dashboard/hr/employees">
            Change managers
          </Link>
        )}
      </PageHeader>
      <StatGrid
        stats={[
          { label: "People", value: current.length },
          { label: "Managers", value: managers.length },
          { label: "Levels", value: Math.max(0, ...tree.map(depthOf)) },
          {
            label: "Largest team",
            value: largest,
            note: largest > LARGE_TEAM ? "Hard for one person to support" : "A manageable size",
          },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle>Reporting lines</CardTitle>
          <CardDescription>People at the top have no line manager recorded.</CardDescription>
        </CardHeader>
        <CardContent>
          {tree.length === 0 ? (
            <EmptyState title="No employees yet" description="Add employees to see the chart." />
          ) : (
            <ul className="flex flex-col gap-3">
              {tree.map((node) => (
                <Branch key={node.id} node={node} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
