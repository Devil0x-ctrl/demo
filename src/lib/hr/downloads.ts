import type { Permissions } from "./permissions";
import type { HrData } from "./types";

/** Who may save records as a spreadsheet. */
export const DOWNLOAD_RULES = {
  managers: "Anyone who can open the page",
  admins: "Owners and administrators only",
  nobody: "Nobody",
} as const;
export type DownloadRule = keyof typeof DOWNLOAD_RULES;

export function downloadRule(data: HrData): DownloadRule {
  const saved = data.integrations.find((row) => row.kind === "downloads")?.settings.who;
  return typeof saved === "string" && Object.hasOwn(DOWNLOAD_RULES, saved) ? (saved as DownloadRule) : "managers";
}

export function canDownloadFiles(data: HrData, can: Permissions): boolean {
  const rule = downloadRule(data);
  return rule === "managers" || (rule === "admins" && can.admin);
}
