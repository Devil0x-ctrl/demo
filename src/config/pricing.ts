/** Example prices, in whole pounds a month before VAT. Change them here and the whole page follows. */
export const SIZES = [
  { upTo: 10, price: 29 },
  { upTo: 25, price: 59 },
  { upTo: 60, price: 119 },
] as const;

export const MOST_PEOPLE = 60;
export const TRADE_PRICE = 39;
/** Paying for a year costs ten months. */
export const MONTHS_PAID_YEARLY = 10;
export const TRIAL_DAYS = 30;

export const TRADES = [
  { id: "construction", label: "Construction", tools: "Construction tools" },
  { id: "lettings", label: "Lettings", tools: "Lettings tools" },
  { id: "general", label: "Another business", tools: null },
] as const;

export type Trade = (typeof TRADES)[number]["id"];

export function priceFor(people: number, trade: Trade) {
  const size = SIZES.find(({ upTo }) => people <= upTo);
  if (!size) return null;
  const tools = TRADES.find(({ id }) => id === trade)?.tools ?? null;
  const monthly = size.price + (tools ? TRADE_PRICE : 0);
  return { size, tools, monthly, yearly: monthly * MONTHS_PAID_YEARLY };
}
