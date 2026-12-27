"use client";

import type { ReactNode } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "cn";
import { LockKeyhole } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { demoLink, findPersona, PERSONAS, type Persona } from "@/lib/demo/people";
import { HR_ROOT } from "@/lib/demo/tour";
import { getPermissions } from "@/lib/hr/permissions";
import { getSidebarItems } from "@/navigation/sidebar/sidebar-items";

import { useHr } from "../hr-provider";

const pagesFor = (persona: Persona, industry: string | null) =>
  getSidebarItems(getPermissions(persona.role), industry).flatMap(({ items }) =>
    items.flatMap((item) => item.subItems ?? [item]),
  );

/** Read from the same menu rules as the real app, so what it says is always true. */
function findLock(pathname: string, role: string, industry: string | null) {
  const [ceo] = PERSONAS;
  const page = pagesFor(ceo, industry)
    .filter(({ url }) => url !== HR_ROOT && (pathname === url || pathname.startsWith(`${url}/`)))
    .sort((a, b) => b.url.length - a.url.length)[0];
  if (!page) return null;
  const allowed = PERSONAS.filter((persona) => pagesFor(persona, industry).some(({ url }) => url === page.url));
  return allowed.some((persona) => persona.role === role) ? null : { title: page.title, allowed };
}

/** Demo only: explains a page this person may not open, and who may. */
export function DemoLock({ children }: Readonly<{ children: ReactNode }>) {
  const { workspace } = useHr();
  const pathname = usePathname();
  const lock = findLock(pathname, workspace.role, workspace.organisation.industry);
  if (!lock) return children;
  const { label, name } = findPersona(workspace.role);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LockKeyhole className="size-4" aria-hidden="true" />
          Locked for {name}: {lock.title}
        </CardTitle>
        <CardDescription>
          This is outside what the role “{label}” may see, so it is not in the menu. In a real company the same rule
          holds even if someone types the address.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <p>These people can open it. Switch to one to see it:</p>
        <div className="flex flex-wrap gap-2">
          {lock.allowed.map((persona) => (
            <a
              key={persona.role}
              className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
              href={demoLink(persona.role, pathname)}
            >
              {persona.label}: {persona.name}
            </a>
          ))}
        </div>
      </CardContent>
      <CardFooter>
        <Link className={buttonVariants({ size: "sm", variant: "ghost" })} href={HR_ROOT}>
          Back to {name.split(" ")[0]}&apos;s home page
        </Link>
      </CardFooter>
    </Card>
  );
}
