"use client";

import { useState } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "cn";
import { ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { NavGroup, NavSubItem } from "@/navigation/sidebar/sidebar-items";

interface Section {
  id: string;
  title: string;
  links: Pick<NavSubItem, "id" | "title" | "url">[];
}

interface Menu {
  title: string;
  sections: Section[];
}

const HOME = "/dashboard/hr";

/** Which word along the top each part of the side menu sits under. Anything new goes under Company. */
const PLACES: Record<string, string> = {
  people: "People",
  hiring: "People",
  talent: "People",
  time: "Time",
  pay: "Money",
  invoices: "Money",
  rent: "Money",
  planning: "Money",
  ai: "AI",
};
const ORDER = ["People", "Time", "Money", "Work", "Company", "AI"];

/** The same pages as the side menu, gathered under a few words. */
export function buildMenus(groups: readonly NavGroup[]): Menu[] {
  const menus = new Map<string, Section[]>(ORDER.map((title) => [title, []]));
  for (const group of groups) {
    for (const item of group.items) {
      if (item.subItems) {
        const place = item.id.startsWith("group-") ? "Work" : (PLACES[item.id] ?? "Company");
        menus.get(place)?.push({ id: item.id, title: item.title, links: item.subItems });
      } else if (item.url !== HOME) {
        const sections = menus.get(PLACES[item.id] ?? "Work");
        const id = PLACES[item.id] ? item.id : "work";
        const section = sections?.find((entry) => entry.id === id);
        if (section) section.links.push(item);
        else sections?.push({ id, title: id === "work" ? (group.label ?? "Your work") : item.title, links: [item] });
      }
    }
  }
  menus.get("AI")?.unshift({
    id: "assistant",
    title: "Assistant",
    links: [{ id: "ask", title: "Ask the AI assistant", url: `${HOME}/ai-workspace` }],
  });
  return [...menus].map(([title, sections]) => ({ title, sections })).filter(({ sections }) => sections.length > 0);
}

const wordClass =
  "flex h-10 items-center gap-1 rounded-full px-2 whitespace-nowrap outline-none transition-colors lg:px-3";
const quiet =
  "text-muted-foreground hover:text-foreground focus-visible:ring-ring aria-expanded:text-foreground aria-expanded:bg-muted focus-visible:ring-2";

function MenuPanel({ menu, pathname }: Readonly<{ menu: Menu; pathname: string }>) {
  const [open, setOpen] = useState(false);
  const isCurrent = menu.sections.some(({ links }) => links.some(({ url }) => url === pathname));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(wordClass, quiet, isCurrent && "text-foreground font-semibold")}>
        {menu.title}
        <ChevronDown className="hidden size-3.5 opacity-60 lg:block" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={10}
        className="max-h-(--available-height) w-auto max-w-[calc(100vw-2rem)] flex-row flex-wrap gap-x-4 gap-y-6 overflow-y-auto p-5"
      >
        {menu.sections.map((section) => (
          <section key={section.id} aria-label={section.title} className="flex min-w-48 flex-col">
            <h2 className="text-muted-foreground px-3 pb-1.5 text-sm">{section.title}</h2>
            <ul className="flex flex-col">
              {section.links.map((link) => (
                <li key={link.id}>
                  <Link
                    prefetch={false}
                    href={link.url}
                    aria-current={link.url === pathname ? "page" : undefined}
                    className="hover:bg-muted focus-visible:ring-ring aria-[current=page]:bg-muted flex rounded-xl px-3 py-2 text-base font-medium outline-none focus-visible:ring-2"
                    onClick={() => setOpen(false)}
                  >
                    {link.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export function FocusNav({ groups }: Readonly<{ groups: readonly NavGroup[] }>) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main menu" className="hidden items-center text-[0.9375rem] md:flex lg:gap-1.5 lg:text-base">
      <Link
        prefetch={false}
        href={HOME}
        aria-current={pathname === HOME ? "page" : undefined}
        className={cn(wordClass, quiet, pathname === HOME && "text-foreground font-semibold")}
      >
        Home
      </Link>
      {buildMenus(groups).map((menu) => (
        <MenuPanel key={menu.title} menu={menu} pathname={pathname} />
      ))}
    </nav>
  );
}
