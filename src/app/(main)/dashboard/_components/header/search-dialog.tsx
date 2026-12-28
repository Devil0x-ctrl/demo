"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { getPermissions } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";
import type { NavMainItem } from "@/navigation/sidebar/sidebar-items";
import { getSidebarItems } from "@/navigation/sidebar/sidebar-items";
import { useIndustryStore } from "@/stores/industry-store";

type SearchItem = {
  id: string;
  group: string;
  label: string;
  url: string;
  icon?: NavMainItem["icon"];
  disabled?: boolean;
  newTab?: boolean;
  keywords?: string[];
};

function getSearchItems(role: OrgRole, industry: string | null): SearchItem[] {
  return getSidebarItems(getPermissions(role), industry).flatMap(({ label, items }) =>
    items.flatMap((item): SearchItem[] => {
      if (item.subItems)
        return item.subItems.map((sub) => ({ ...sub, group: item.title, label: sub.title, icon: item.icon }));
      return [{ ...item, group: label ?? "Start", label: item.title }];
    }),
  );
}

function groupBy(items: SearchItem[]) {
  const groups = [...new Set(items.map((item) => item.group))];
  return groups.map((group) => ({
    group,
    items: items.filter((item) => item.group === group),
  }));
}

export function SearchDialog({
  role,
  industry: savedIndustry,
  isIcon = false,
}: Readonly<{ role: OrgRole; industry: string | null; isIcon?: boolean }>) {
  const currentIndustry = useIndustryStore((state) => state.industry);
  const searchItems = getSearchItems(role, currentIndustry === undefined ? savedIndustry : currentIndustry);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "j" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleOpenChange = (value: boolean) => {
    setOpen(value);
    if (!value) setQuery("");
  };

  const handleSelect = (item: SearchItem) => {
    if (item.disabled) return;
    handleOpenChange(false);
    if (item.newTab) {
      window.open(item.url, "_blank", "noopener,noreferrer");
    } else {
      router.push(item.url);
    }
  };

  const renderGroups = (items: SearchItem[]) =>
    groupBy(items).map(({ group, items: groupItems }, index) => (
      <React.Fragment key={group}>
        {index > 0 && <CommandSeparator />}
        <CommandGroup heading={group}>
          {groupItems.map((item) => (
            <CommandItem
              disabled={item.disabled}
              key={`${group}-${item.id}`}
              value={`${item.group} ${item.label}`}
              keywords={item.keywords}
              onSelect={() => handleSelect(item)}
            >
              <span className="flex min-w-0 items-center gap-2">
                {item.icon && <item.icon />}
                <span className="truncate">{item.label}</span>
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      </React.Fragment>
    ));

  return (
    <>
      {isIcon ? (
        <Button size="icon" variant="ghost" aria-label="Search" onClick={() => handleOpenChange(true)}>
          <Search />
        </Button>
      ) : (
        <Button
          onClick={() => handleOpenChange(true)}
          variant="link"
          className="text-muted-foreground px-0! font-normal hover:no-underline"
        >
          <Search data-icon="inline-start" />
          Search
          <kbd className="bg-muted inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[10px] font-medium select-none">
            <span className="text-xs">⌘</span>J
          </kbd>
        </Button>
      )}
      <CommandDialog open={open} onOpenChange={handleOpenChange}>
        <Command>
          <CommandInput placeholder="Find a page, e.g. holiday or payroll" value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            {renderGroups(searchItems)}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
