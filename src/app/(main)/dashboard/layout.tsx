import type { ReactNode } from "react";

import { cookies } from "next/headers";

import { cn } from "cn";

import { AppSidebar } from "@/app/(main)/dashboard/_components/sidebar/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { getWorkspace } from "@/lib/server/workspace";
import { getPreference } from "@/server/server-actions";
import { SavedLookProvider } from "@/stores/preferences/look-provider";

import { AppHeader } from "./_components/header/app-header";
import { FocusHeader } from "./_components/header/focus-header";
import { LayoutControls } from "./_components/header/layout-controls";
import { LookMenu } from "./_components/header/look-menu";
import { SearchDialog } from "./_components/header/search-dialog";
import { ThemeSwitcher } from "./_components/header/theme-switcher";

async function getAccount() {
  const workspace = await getWorkspace();
  return {
    name: workspace?.user.name ?? "Account",
    email: workspace?.user.email ?? "",
    avatar: "",
    isDemo: workspace?.mode === "demo",
    // Someone who has not joined a company yet gets the smallest menu.
    industry: workspace?.organisation.industry ?? null,
    role: workspace?.role ?? ("employee" as const),
  };
}

export default async function Layout({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
  const [look, variant, collapsible, account] = await Promise.all([
    getPreference("app_look"),
    getPreference("sidebar_variant"),
    getPreference("sidebar_collapsible"),
    getAccount(),
  ]);

  return (
    <SavedLookProvider look={look}>
      <SidebarProvider
        defaultOpen={defaultOpen}
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 68)",
          } as React.CSSProperties
        }
      >
        <AppSidebar
          account={account}
          role={account.role}
          industry={account.industry}
          variant={variant}
          collapsible={collapsible}
        />
        <SidebarInset
          className={cn(
            "[html[data-content-layout=centered]_&>*]:mx-auto",
            "[html[data-content-layout=centered]_&>*]:w-full",
            "[html[data-content-layout=centered]_&>*]:max-w-screen-2xl",
            "peer-data-[variant=inset]:border",
            "[--dashboard-header-height:--spacing(12)]",
            "min-w-0 overflow-x-clip",
          )}
        >
          <AppHeader
            focus={<FocusHeader account={account} role={account.role} industry={account.industry} />}
            classic={
              <header
                className={cn(
                  "flex h-12 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12",
                  // Handle sticky navbar style with conditional classes so blur, background, z-index, and rounded corners remain consistent across all SidebarVariant layouts.
                  "[html[data-navbar-style=sticky]_&]:bg-background/50 [html[data-navbar-style=sticky]_&]:sticky [html[data-navbar-style=sticky]_&]:top-0 [html[data-navbar-style=sticky]_&]:z-50 [html[data-navbar-style=sticky]_&]:overflow-hidden [html[data-navbar-style=sticky]_&]:rounded-t-[inherit] [html[data-navbar-style=sticky]_&]:backdrop-blur-md",
                )}
              >
                <div className="flex w-full items-center justify-between px-4 lg:px-6">
                  <div className="flex items-center gap-1 lg:gap-2">
                    <SidebarTrigger className="-ml-1" />
                    <Separator
                      orientation="vertical"
                      className="mx-2 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
                    />
                    <SearchDialog role={account.role} industry={account.industry} />
                  </div>
                  <div className="flex items-center gap-2">
                    <LookMenu />
                    <LayoutControls />
                    <ThemeSwitcher />
                  </div>
                </div>
              </header>
            }
          />
          {/* Pages can set data-content-padding="false" to render full-bleed app layouts. */}
          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden p-4 has-data-[content-padding=false]:p-0 md:p-6 md:has-data-[content-padding=false]:p-0">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </SavedLookProvider>
  );
}
