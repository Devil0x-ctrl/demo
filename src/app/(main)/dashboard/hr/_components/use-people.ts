"use client";

import { fullName, isCurrentEmployee } from "@/lib/hr/metrics";

import { useHr } from "./hr-provider";

/** Names and choices for the people this person is allowed to see. */
export function usePeople() {
  const { data, can, ownEmployeeId } = useHr();
  const byId = new Map(data.employees.map((employee) => [employee.id, employee]));
  const current = data.employees
    .filter((employee) => isCurrentEmployee(employee))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  const toOption = (employee: (typeof current)[number]) => ({ value: employee.id, label: fullName(employee) });

  return {
    current,
    options: current.map(toOption),
    /** Reviewers can act for others. Everyone else can only submit for themselves. */
    requestOptions: current.filter((employee) => can.review || employee.id === ownEmployeeId).map(toOption),
    nameOf: (id: string) => fullName(byId.get(id)),
    find: (id: string) => byId.get(id),
  };
}
