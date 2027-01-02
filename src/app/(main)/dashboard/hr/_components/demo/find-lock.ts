import { PERSONAS, type Persona } from "@/lib/demo/people";
import { HR_ROOT } from "@/lib/demo/tour";
import { getPermissions } from "@/lib/hr/permissions";
import { getSidebarItems } from "@/navigation/sidebar/sidebar-items";

const pagesFor = (persona: Persona, industry: string | null) =>
  getSidebarItems(getPermissions(persona.role), industry).flatMap(({ items }) =>
    items.flatMap((item) => item.subItems ?? [item]),
  );

/** Read from the same menu rules as the real app, so what it says is always true. */
export function findLock(pathname: string, role: string, industry: string | null) {
  const [ceo] = PERSONAS;
  const page = pagesFor(ceo, industry)
    .filter(({ url }) => url !== HR_ROOT && (pathname === url || pathname.startsWith(`${url}/`)))
    .sort((a, b) => b.url.length - a.url.length)[0];
  if (!page) return null;
  const allowed = PERSONAS.filter((persona) => pagesFor(persona, industry).some(({ url }) => url === page.url));
  return allowed.some((persona) => persona.role === role) ? null : { title: page.title, allowed };
}
