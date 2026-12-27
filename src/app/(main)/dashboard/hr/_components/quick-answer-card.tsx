"use client";

import Link from "next/link";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { quickAnswer } from "@/lib/hr/ai/quick-answers";
import { allowedTopics, limitData, limitPermissions } from "@/lib/hr/ai/topics";
import { getPermissions } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";
import { getSidebarItems } from "@/navigation/sidebar/sidebar-items";

import { useHr } from "./hr-provider";

/** Shows the sample workspace the way another role would see it. */
function viewAs(role: OrgRole, { demo, data, workspace, ownEmployeeId }: ReturnType<typeof useHr>) {
  const topics = allowedTopics(role, null);
  const seen = demo?.viewAs(role) ?? { data, ownEmployeeId };
  return {
    data: limitData(seen.data, topics, seen.ownEmployeeId),
    workspace: { ...workspace, role },
    can: limitPermissions(getPermissions(role), topics),
  };
}

/** Shown when the AI provider cannot answer, so people still get something useful. */
export function QuickAnswerCard({ question, role }: Readonly<{ question: string; role?: OrgRole }>) {
  const hr = useHr();
  const { data, workspace, can } = role ? viewAs(role, hr) : hr;
  const pages = getSidebarItems(can, workspace.organisation.industry).flatMap(({ items }) =>
    items
      .flatMap((item) => item.subItems ?? [item])
      .map(({ title, url, keywords }) => ({ title, url, words: keywords ?? [] })),
  );
  const answer = quickAnswer(question, { data, workspace, can, pages });

  return (
    <Card size="sm" className="max-w-xl">
      <CardHeader>
        <CardTitle>{answer.text}</CardTitle>
        <CardDescription>Built-in answer from your records, without AI</CardDescription>
      </CardHeader>
      {(answer.lines.length > 0 || answer.links.length > 0) && (
        <CardContent className="flex flex-col gap-3">
          {answer.lines.length > 0 && (
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {answer.lines.map((line, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: two records can read the same, and the list never changes
                <li key={index} className="break-words">
                  {line}
                </li>
              ))}
            </ul>
          )}
          {answer.links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {answer.links.map((link) => (
                <Link
                  key={link.href}
                  className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                  href={link.href}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
