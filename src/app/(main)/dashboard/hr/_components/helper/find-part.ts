/** A part of a page the tour can light up. Words are matched to what is on the screen. */
export type Part =
  | "summary"
  | "actions"
  | "row"
  | "chat"
  | { card: string }
  | { button: string }
  /** The line of one record, by its id. */
  | { record: string };

const SELECTORS = {
  summary: '[aria-label="Summary"]',
  actions: '[data-help="actions"]',
  row: '[data-help="row"]',
  chat: '[data-help="chat"]',
} as const;

const startsWith = (elements: Iterable<Element>, words: string) =>
  words === "" ? null : ([...elements].find((element) => element.textContent?.trim().startsWith(words)) ?? null);

function findOne(page: Element, part: Part): Element | null {
  if (typeof part === "string") return page.querySelector(SELECTORS[part]);
  if ("record" in part) return page.querySelector(`[data-record="${CSS.escape(part.record)}"]`);
  if ("card" in part) {
    const title = startsWith(page.querySelectorAll('[data-slot="card-title"]'), part.card);
    return title?.closest('[data-slot="card"]') ?? null;
  }
  return startsWith(page.querySelectorAll("header button, header a"), part.button);
}

/** The first of these parts that is on the page right now. */
export function findPart(parts: Part | Part[]): Element | null {
  const page = document.querySelector("main");
  if (!page) return null;
  for (const part of Array.isArray(parts) ? parts : [parts]) {
    const element = findOne(page, part);
    if (element) return element;
  }
  return null;
}
