export const INVOICE_DESIGNS = [
  { id: "simple", label: "Simple", description: "Plain black and white. Suits any business." },
  { id: "trade", label: "Trade", description: "A strong coloured heading, with labour and materials added up." },
  { id: "pay_first", label: "Pay first", description: "The amount, the date and how to pay come first." },
  { id: "formal", label: "Formal", description: "A classic letterhead with your name in the centre." },
] as const;

export type InvoiceDesign = (typeof INVOICE_DESIGNS)[number]["id"];

/** Anything unknown, or a database without this update, gets the plain design. */
export const readDesign = (value: unknown): InvoiceDesign =>
  INVOICE_DESIGNS.find((design) => design.id === value)?.id ?? "simple";

const SUGGESTED: Record<string, { design: InvoiceDesign; why: string }> = {
  construction: { design: "trade", why: "Clients can see labour and materials apart, which also helps with CIS." },
  lettings: { design: "pay_first", why: "Landlords and tenants see what to pay and when, straight away." },
  hr_services: { design: "pay_first", why: "Monthly fees get paid sooner when the amount and date come first." },
  healthcare: { design: "pay_first", why: "Accounts teams find the amount and your bank details at once." },
  charity: { design: "formal", why: "Funders and trustees expect a proper letterhead." },
  education: { design: "formal", why: "Schools and parents expect a proper letterhead." },
  business_consulting: { design: "formal", why: "A calm letterhead suits professional fees." },
  legal_services: { design: "formal", why: "A calm letterhead suits professional fees." },
  general: { design: "trade", why: "A bold heading makes a small business easy to remember." },
};

export const suggestDesign = (industry: string | null) => SUGGESTED[industry ?? ""] ?? SUGGESTED.general;

export const DEFAULT_COLOUR = "#1f2937";

/** All of these are dark enough for white writing. */
export const INVOICE_COLOURS = [
  { value: DEFAULT_COLOUR, label: "Charcoal" },
  { value: "#1e3a8a", label: "Navy" },
  { value: "#0f5c5c", label: "Teal" },
  { value: "#166534", label: "Green" },
  { value: "#9a3412", label: "Brick" },
  { value: "#7f1d3f", label: "Burgundy" },
] as const;

const HEX = /^#[0-9a-f]{6}$/;
type Rgb = [red: number, green: number, blue: number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) =>
  `#${rgb
    .map((part) =>
      Math.max(0, Math.min(255, Math.round(part)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** How clearly white writing stands out on a colour, from 1 to 21. 4.5 is the accepted minimum. */
export function contrastWithWhite(hex: string): number {
  const [red, green, blue] = toRgb(hex).map((part) => {
    const share = part / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05);
}

/** The same colour, made just dark enough to read white writing on it. */
export function darkEnough(hex: string): string {
  let rgb = toRgb(hex);
  while (contrastWithWhite(toHex(rgb)) < 5) rgb = rgb.map((part) => part * 0.94) as Rgb;
  return toHex(rgb);
}

export const readColour = (value: unknown): string =>
  typeof value === "string" && HEX.test(value) ? darkEnough(value) : DEFAULT_COLOUR;

/** The main colour in a picture, given its pixels. Null when it is black, white or grey. */
export function mainColour(pixels: ArrayLike<number>): string | null {
  const buckets = Array.from({ length: 24 }, () => ({ weight: 0, rgb: [0, 0, 0] as Rgb }));
  let solid = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3] < 128) continue;
    solid += 1;
    const rgb: Rgb = [pixels[at], pixels[at + 1], pixels[at + 2]];
    const high = Math.max(...rgb);
    const range = high - Math.min(...rgb);
    // Skips white backgrounds, black writing and greys.
    if (range < 40 || high < 50) continue;
    const [red, green, blue] = rgb;
    let hue = (red - green) / range + 4;
    if (high === red) hue = ((green - blue) / range + 6) % 6;
    else if (high === green) hue = (blue - red) / range + 2;
    const bucket = buckets[Math.floor(hue * 4) % 24];
    bucket.weight += range;
    bucket.rgb = bucket.rgb.map((part, index) => part + rgb[index] * range) as Rgb;
  }
  const best = buckets.reduce((top, bucket) => (bucket.weight > top.weight ? bucket : top));
  // A few coloured dots at the edge of black letters are not a brand colour.
  if (best.weight < solid * 2) return null;
  return darkEnough(toHex(best.rgb.map((part) => part / best.weight) as Rgb));
}
