import { type Tailoring, tailoringFor } from "@/lib/hr/tailoring";

import { useHr } from "./hr-provider";

const present = (values: (string | null)[]) => values.filter((value): value is string => Boolean(value));

/** Suggestions for forms: what this company already uses, then ideas for its industry. */
export function useIdeas(): Tailoring {
  const { data, workspace } = useHr();
  const ideas = tailoringFor(workspace.organisation.industry);
  const merge = (used: (string | null)[], extra: string[]) => [...new Set([...present(used), ...extra])];
  return {
    ...ideas,
    departments: merge(
      data.employees.map((person) => person.department),
      ideas.departments,
    ),
    jobTitles: merge(
      data.employees.map((person) => person.job_title),
      ideas.jobTitles,
    ),
    places: merge(
      data.employees.map((person) => person.location),
      ideas.places,
    ),
  };
}
