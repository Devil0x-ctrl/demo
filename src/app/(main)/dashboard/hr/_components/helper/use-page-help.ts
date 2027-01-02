import { useMemo } from "react";

import { usePathname } from "next/navigation";

import { todayKey } from "@/lib/hr/format";

import { findLock } from "../demo/find-lock";
import { useHr } from "../hr-provider";
import { getPageHelp } from "./page-help";

/** The helper for this page. Only in the demo, and never for a page this person may not open. */
export function usePageHelp() {
  const pathname = usePathname();
  const { workspace, data, can, status, ownEmployeeId } = useHr();
  const { mode, role, organisation } = workspace;
  return useMemo(() => {
    if (mode !== "demo" || status !== "ready" || findLock(pathname, role, organisation.industry)) return null;
    return getPageHelp(pathname, { data, can, industry: organisation.industry, ownEmployeeId, today: todayKey() });
  }, [mode, status, pathname, role, organisation.industry, data, can, ownEmployeeId]);
}
