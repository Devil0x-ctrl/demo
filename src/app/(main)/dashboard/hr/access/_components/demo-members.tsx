"use client";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { demoLink, PERSONAS } from "@/lib/demo/people";
import { ROLE_LABELS } from "@/lib/hr/permissions";

import { RecordTable, RowActions, TwoLine } from "../../_components/page-kit";

/** The sample company's logins. Each can be tried in one click. */
export function DemoMembers() {
  return (
    <RecordTable
      title="People with access"
      description="In your own company you invite people here and choose a role for each."
      rows={PERSONAS.map((persona) => ({ id: persona.role, ...persona }))}
      emptyTitle="No one yet"
      emptyDescription="People you invite will show here."
      columns={[
        { header: "Person", cell: (row) => <TwoLine primary={row.name} secondary={row.label} /> },
        { header: "Role", cell: (row) => ROLE_LABELS[row.role] },
        {
          header: "What they see",
          cell: (row) => <span className="block max-w-sm whitespace-normal">{row.summary}</span>,
        },
        {
          header: "Actions",
          align: "right",
          cell: (row) => (
            <RowActions>
              <a className={cn(buttonVariants({ size: "sm", variant: "outline" }))} href={demoLink(row.role)}>
                See it as {row.name.split(" ")[0]}
              </a>
            </RowActions>
          ),
        },
      ]}
    />
  );
}
