"use client";

import type { ReactNode } from "react";

import { KeyRound } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { useHr } from "../../_components/hr-provider";
import { ChangeIndustryButton } from "../../_components/industry-chooser";
import { EmptyState, PageHeader } from "../../_components/page-kit";

/** These pages are for the people who run a lettings agency's work. */
export function LettingsGate({ children }: Readonly<{ children: ReactNode }>) {
  const { can, workspace } = useHr();
  if (!can.viewWork) {
    return <EmptyState title="This page is private" description="Ask an administrator if you need access." />;
  }
  if (workspace.organisation.industry !== "lettings") {
    return (
      <>
        <PageHeader
          section="Lettings"
          title="For lettings agencies"
          description="Rent, repairs, safety and move-ins."
        />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4" aria-hidden="true" />
              This page is for lettings agencies
            </CardTitle>
            <CardDescription>
              {can.admin
                ? "Choose Lettings agency as your industry to use it. You can switch back at any time."
                : "Ask an administrator to choose Lettings agency as your industry."}
            </CardDescription>
          </CardHeader>
          {can.admin && (
            <CardContent>
              <ChangeIndustryButton />
            </CardContent>
          )}
        </Card>
      </>
    );
  }
  return children;
}
