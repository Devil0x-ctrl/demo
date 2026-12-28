"use client";

import { LayoutTemplate } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LOOK_OPTIONS, type Look } from "@/lib/preferences/look";
import { useLook } from "@/stores/preferences/look-provider";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

/** Switches between the two designs. Only this person's screen changes, and no records do. */
export function LookMenu() {
  const look = useLook();
  const setPreference = usePreferencesStore((state) => state.setPreference);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" aria-label="Change the look" />}>
        <LayoutTemplate data-icon="inline-start" />
        <span className="hidden lg:inline">Look</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel>How the app looks for you</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={look}
            onValueChange={(value: Look) => {
              setPreference("app_look", value);
              window.scrollTo({ top: 0 });
            }}
          >
            {LOOK_OPTIONS.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value} closeOnClick>
                <span className="flex flex-col">
                  <span className="font-medium">{option.label}</span>
                  <span className="text-muted-foreground text-xs">{option.description}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
