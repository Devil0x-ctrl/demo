"use client";

import Link from "next/link";

import { Building2, ShieldCheck } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ThemeMode } from "@/lib/preferences/theme";
import { getInitials } from "@/lib/utils";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { type Account, LeaveItem } from "../sidebar/nav-user";

const MODES: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Same as my device" },
];

export function AccountMenu({ user }: Readonly<{ user: Account }>) {
  const themeMode = usePreferencesStore((state) => state.values.theme_mode);
  const setPreference = usePreferencesStore((state) => state.setPreference);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="icon" variant="ghost" aria-label={`Your account: ${user.name}`} />}>
        <Avatar>
          <AvatarImage src={user.avatar || undefined} alt="" />
          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col">
            <span className="text-foreground truncate text-base font-medium">{user.name}</span>
            <span className="truncate">{user.email}</span>
          </DropdownMenuLabel>
          <DropdownMenuItem render={<Link prefetch={false} href="/dashboard/hr/settings" />}>
            <Building2 />
            Company settings
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link prefetch={false} target="_blank" href="/privacy" />}>
            <ShieldCheck />
            Privacy & terms
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Light or dark</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={themeMode}
            onValueChange={(mode: ThemeMode) => setPreference("theme_mode", mode)}
          >
            {MODES.map(({ value, label }) => (
              <DropdownMenuRadioItem key={value} value={value}>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <LeaveItem isDemo={user.isDemo} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
