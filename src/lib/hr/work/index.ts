import { todayKey } from "../format";
import type { Permissions } from "../permissions";
import type { HrData, WorkRecord, WorkTable, WorkValues } from "../types";
import { CHARITY_MODULES } from "./charity";
import { CONSTRUCTION_MODULES } from "./construction";
import { FINANCE_MODULES } from "./finance";
import { LETTINGS_MODULES } from "./lettings";
import { PEOPLE_MODULES } from "./people";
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

export const ALL_MODULES: WorkModule[] = [
  ...new Set([...Object.values(BY_INDUSTRY).flat(), ...PEOPLE_MODULES, ...FINANCE_MODULES]),
];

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

export const kindLabel = (module: WorkModule, record: WorkRecord) =>
  module.kinds.find((kind) => kind.value === record.data.kind)?.label ?? "—";

export const findStatus = (module: WorkModule, record: WorkRecord) =>
  module.statuses.find((status) => status.value === record.status);

export const statusesFor = (module: WorkModule, values: WorkValues) =>
  module.statuses.filter((status) => status.when?.(values) ?? true);

export const isClosed = (module: WorkModule, record: WorkRecord) => Boolean(findStatus(module, record)?.closed);

export const tableOf = (module: WorkModule): WorkTable => module.table ?? "industry_records";

export const recordsIn = (data: HrData, module: WorkModule): WorkRecord[] => data[tableOf(module)];

export const recordsFor = (data: HrData, module: WorkModule): WorkRecord[] =>
  recordsIn(data, module).filter((record) => record.module === module.id);

/** What this person may do with a kind of record. The database applies the same rules to every request. */
export function moduleAccess(module: WorkModule, can: Permissions) {
  const manage = {
    work: can.manageWork,
    team: can.review,
    hr: can.manageHr,
    finance: can.finance,
    contracts: can.finance || can.legal,
  }[module.access ?? "work"];
  const readsWork = tableOf(module) === "industry_records" && can.viewWork;
  return {
    manage,
    view: manage || readsWork || Boolean(module.everyone ?? module.sharedWithPerson),
    addOwn: Boolean(module.selfService),
  };
}

/** What needs doing on one record. Finished records are left alone. */
export function checksFor(module: WorkModule, record: WorkRecord, data: HrData, today = todayKey()): WorkCheck[] {
  if (!module.checks || isClosed(module, record)) return [];
  const records = recordsIn(data, module);
  return module.checks(
    record,
    today,
    records.find((row) => row.id === record.parent_id),
    { records, person: data.employees.find((person) => person.id === record.employee_id) },
  );
}

export interface WorkIssue extends WorkCheck {
  record: WorkRecord;
  module: WorkModule;
}

/** Everything urgent or due soon across these kinds of record, most urgent first. */
export function findIssues(data: HrData, modules: WorkModule[], today = todayKey()): WorkIssue[] {
  return modules
    .flatMap((module) =>
      recordsFor(data, module).flatMap((record) =>
        checksFor(module, record, data, today)
          .filter((check) => check.level === "urgent" || check.level === "soon")
          .map((check) => ({ ...check, record, module })),
      ),
    )
    .sort((a, b) => Number(b.level === "urgent") - Number(a.level === "urgent"));
}

export const getWorkIssues = (data: HrData, industry: string | null, today = todayKey()) =>
  findIssues(data, modulesFor(industry), today);

/** Every kind of record this person manages, for their industry and the whole company. */
export const managedModules = (industry: string | null, can: Permissions) =>
  [...modulesFor(industry), ...PEOPLE_MODULES, ...FINANCE_MODULES].filter((module) => {
    const access = moduleAccess(module, can);
    return access.manage || (tableOf(module) === "industry_records" && access.view);
  });

export * from "./helpers";
export { needsLandlord, nextPlanned, REPAIR_DAYS } from "./lettings";
export type * from "./types";
export { FINANCE_MODULES, PEOPLE_MODULES };
