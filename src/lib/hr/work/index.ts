import { todayKey } from "../format";
import type { HrData, IndustryRecord, WorkValues } from "../types";
import { CHARITY_MODULES } from "./charity";
import { CONSTRUCTION_MODULES } from "./construction";
import { LETTINGS_MODULES } from "./lettings";
import {
  CONSULTING_MODULES,
  EDUCATION_MODULES,
  GENERAL_MODULES,
  HEALTHCARE_MODULES,
  HR_MODULES,
  LEGAL_MODULES,
} from "./services";
import type { WorkCheck, WorkField, WorkModule } from "./types";

const BY_INDUSTRY: Record<string, WorkModule[]> = {
  construction: CONSTRUCTION_MODULES,
  lettings: LETTINGS_MODULES,
  hr_services: HR_MODULES,
  charity: CHARITY_MODULES,
  general: GENERAL_MODULES,
  business_consulting: CONSULTING_MODULES,
  education: EDUCATION_MODULES,
  healthcare: HEALTHCARE_MODULES,
  legal_services: LEGAL_MODULES,
};

export const ALL_MODULES: WorkModule[] = [...new Set(Object.values(BY_INDUSTRY).flat())];

export const modulesFor = (industry: string | null | undefined): WorkModule[] => BY_INDUSTRY[industry ?? ""] ?? [];

export const findModule = (id: string) => ALL_MODULES.find((module) => module.id === id);

export const workUrl = (moduleId: string, recordId?: string) =>
  `/dashboard/hr/work/${moduleId}${recordId ? `/${recordId}` : ""}`;

/** The first question of every form. */
export const kindField = (module: WorkModule): WorkField => ({
  name: "kind",
  label: module.kindQuestion,
  type: "select",
  required: true,
  options: module.kinds,
});

export const kindLabel = (module: WorkModule, record: IndustryRecord) =>
  module.kinds.find((kind) => kind.value === record.data.kind)?.label ?? "—";

export const findStatus = (module: WorkModule, record: IndustryRecord) =>
  module.statuses.find((status) => status.value === record.status);

export const statusesFor = (module: WorkModule, values: WorkValues) =>
  module.statuses.filter((status) => status.when?.(values) ?? true);

export const isClosed = (module: WorkModule, record: IndustryRecord) => Boolean(findStatus(module, record)?.closed);

/** What needs doing on one record. Finished records are left alone. */
export function checksFor(
  module: WorkModule,
  record: IndustryRecord,
  records: IndustryRecord[],
  today = todayKey(),
): WorkCheck[] {
  if (!module.checks || isClosed(module, record)) return [];
  return module.checks(
    record,
    today,
    records.find((row) => row.id === record.parent_id),
  );
}

export interface WorkIssue extends WorkCheck {
  record: IndustryRecord;
  module: WorkModule;
}

/** Everything urgent or due soon across the chosen industry, most urgent first. */
export function getWorkIssues(data: HrData, industry: string | null, today = todayKey()): WorkIssue[] {
  const issues = modulesFor(industry).flatMap((module) =>
    data.industry_records
      .filter((record) => record.module === module.id)
      .flatMap((record) =>
        checksFor(module, record, data.industry_records, today)
          .filter((check) => check.level === "urgent" || check.level === "soon")
          .map((check) => ({ ...check, record, module })),
      ),
  );
  return issues.sort((a, b) => Number(b.level === "urgent") - Number(a.level === "urgent"));
}

export * from "./helpers";
export type * from "./types";
