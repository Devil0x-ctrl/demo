/**
 * Who runs the app, as shown on the privacy and terms pages.
 * Anything left as null is simply not shown. Fill these in once they are confirmed.
 */
export const LEGAL: {
  brand: string;
  contactUrl: string;
  /** How soon people can expect a reply. Only promise what you can keep. */
  replyWithin: string;
  legalName: string | null;
  address: string | null;
  email: string | null;
  icoNumber: string | null;
  updated: string;
} = {
  brand: "NinjaByte",
  contactUrl: "/contact",
  replyWithin: "two working days",
  legalName: null,
  address: null,
  email: null,
  icoNumber: null,
  updated: "2026-12-28",
};
