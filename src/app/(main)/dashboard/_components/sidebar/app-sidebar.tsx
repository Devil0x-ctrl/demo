"use client";

import Link from "next/link";

import { useShallow } from "zustand/react/shallow";

import { AppLogo } from "@/components/app-logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { APP_CONFIG } from "@/config/app-config";
import { getPermissions } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";
import { getSidebarItems } from "@/navigation/sidebar/sidebar-items";
import { useIndustryStore } from "@/stores/industry-store";
import { useLook } from "@/stores/preferences/look-provider";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { NavMain } from "./nav-main";
import { type Account, NavUser } from "./nav-user";

export function AppSidebar({
  account,
  role,
  industry: savedIndustry,
  ...props
}: React.ComponentProps<typeof Sidebar> & { account: Account; role: OrgRole; industry: string | null }) {
  const { sidebarVariant, sidebarCollapsible, isSynced } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.values.sidebar_variant,
      sidebarCollapsible: s.values.sidebar_collapsible,
      isSynced: s.isSynced,
    })),
  );

  const currentIndustry = useIndustryStore((state) => state.industry);
  const industry = currentIndustry === undefined ? savedIndustry : currentIndustry;
  // The Studio look always has its menu on a panel of its own.
  const isStudio = useLook() === "studio";
  const chosen = isSynced ? sidebarVariant : props.variant;
  const variant = isStudio ? "floating" : chosen;
  const collapsible = isSynced ? sidebarCollapsible : props.collapsible;

  return (
    <Sidebar {...props} variant={variant} collapsible={collapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link prefetch={false} href="/dashboard/hr" />}>
              <AppLogo />
              <span className="text-base font-semibold">{APP_CONFIG.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={getSidebarItems(getPermissions(role), industry)} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={account} />
      </SidebarFooter>
    </Sidebar>
  );
}
