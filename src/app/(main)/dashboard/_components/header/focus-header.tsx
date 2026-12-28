"use client";

import Link from "next/link";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { APP_CONFIG } from "@/config/app-config";
import { getPermissions } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";
import { getSidebarItems } from "@/navigation/sidebar/sidebar-items";
import { useIndustryStore } from "@/stores/industry-store";

import type { Account } from "../sidebar/nav-user";
import { AccountMenu } from "./account-menu";
import { FocusNav } from "./focus-nav";
import { LookMenu } from "./look-menu";
import { SearchDialog } from "./search-dialog";

interface FocusHeaderProps {
  account: Account;
  role: OrgRole;
  industry: string | null;
}

/** The bar along the top of the Focus look. On a phone, the button on the left opens the full menu. */
export function FocusHeader({ account, role, industry: savedIndustry }: Readonly<FocusHeaderProps>) {
  const currentIndustry = useIndustryStore((state) => state.industry);
  const industry = currentIndustry === undefined ? savedIndustry : currentIndustry;

  return (
    <header
      data-slot="focus-header"
      className="bg-background/85 sticky top-0 z-50 flex h-18 shrink-0 items-center backdrop-blur-xl print:hidden"
    >
      <div className="flex w-full items-center justify-between gap-2 px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-1">
          <SidebarTrigger className="-ml-2 md:hidden" />
          <Link prefetch={false} href="/dashboard/hr" className="truncate text-lg font-semibold tracking-tight">
            {APP_CONFIG.name}
          </Link>
        </div>
        <FocusNav groups={getSidebarItems(getPermissions(role), industry)} />
        <div className="flex items-center justify-end gap-1">
          <SearchDialog role={role} industry={savedIndustry} isIcon />
          <LookMenu />
          <AccountMenu user={account} />
        </div>
      </div>
    </header>
  );
}
