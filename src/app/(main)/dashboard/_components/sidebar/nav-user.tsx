"use client";

import Link from "next/link";

import { Building2, EllipsisVertical, LogOut, ShieldCheck } from "lucide-react";

import { signOut } from "@/app/(main)/onboarding/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { getInitials } from "@/lib/utils";

export interface Account {
  readonly name: string;
  readonly email: string;
  readonly avatar: string;
  readonly isDemo: boolean;
}

export function LeaveItem({ isDemo }: Readonly<{ isDemo: boolean }>) {
  return isDemo ? (
    // A full page load drops the demo records from memory.
    <DropdownMenuItem render={<a href="/demo/exit">Leave demo</a>}>
      <LogOut />
      Leave demo
    </DropdownMenuItem>
  ) : (
    <DropdownMenuItem onClick={() => void signOut()}>
      <LogOut />
      Log out
    </DropdownMenuItem>
  );
}

export function NavUser({ user }: { readonly user: Account }) {
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
              />
            }
          >
            <Avatar className="h-8 w-8 rounded-lg grayscale">
              <AvatarImage src={user.avatar || undefined} alt={user.name} />
              <AvatarFallback className="rounded-lg">{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="text-muted-foreground truncate text-xs">{user.email}</span>
            </div>
            <EllipsisVertical className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--anchor-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <div className="flex items-center gap-2 px-2 py-1.5 text-left text-sm">
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage src={user.avatar || undefined} alt={user.name} />
                <AvatarFallback className="rounded-lg">{getInitials(user.name)}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="text-muted-foreground truncate text-xs">{user.email}</span>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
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
            <LeaveItem isDemo={user.isDemo} />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
